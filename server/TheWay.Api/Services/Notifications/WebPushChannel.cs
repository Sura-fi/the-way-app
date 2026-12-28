using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Data;
using WebPush;

namespace TheWay.Api.Services.Notifications;

/// <summary>
/// Phone notifications (Web Push). For each browser the person subscribed:
///   1. the message is encrypted with that browser's keys (only it can read it),
///   2. signed with our VAPID key (so the push service trusts us),
///   3. posted to the browser's push service (Google, Apple, Mozilla, Microsoft),
///   4. which wakes the phone; our service worker (client/worker/index.ts) shows it.
/// A push service answering 404/410 means that subscription is gone (app
/// uninstalled, permission removed): we delete it so we stop trying.
/// </summary>
public class WebPushChannel : INotificationChannel
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static bool _warnedNotConfigured;

    private readonly AppDbContext _db;
    private readonly VapidSettings _vapid;
    private readonly WebPushClient _client;
    private readonly ILogger<WebPushChannel> _logger;

    public WebPushChannel(AppDbContext db, IOptions<VapidSettings> vapid, IHttpClientFactory http, ILogger<WebPushChannel> logger)
    {
        _db = db;
        _vapid = vapid.Value;
        _client = new WebPushClient(http.CreateClient("webpush"));
        _logger = logger;
    }

    public string Name => "push";

    // Away from the app (or urgent/test): only if they left phone notifications on
    public bool Wants(Recipient recipient, bool everywhere) =>
        recipient.Settings.PushEnabled && (everywhere || !recipient.Online);

    public async Task<int> SendAsync(Recipient recipient, Notice notice, CancellationToken cancellationToken)
    {
        if (!_vapid.IsConfigured)
        {
            if (!_warnedNotConfigured)
            {
                _logger.LogWarning("Phone notifications are off: Vapid:PublicKey/PrivateKey/Subject are not set.");
                _warnedNotConfigured = true;
            }
            return 0;
        }

        var subscriptions = await _db.PushSubscriptions
            .Where(s => s.UserId == recipient.UserId)
            .ToListAsync(cancellationToken);
        if (subscriptions.Count == 0) return 0;

        // What the service worker receives (it builds the notification from this)
        var payload = JsonSerializer.Serialize(new
        {
            kind = notice.Kind,
            title = notice.Title.For(recipient.Locale),
            body = notice.Body.For(recipient.Locale),
            url = notice.Url,
            urgent = notice.Urgent,
            badge = notice.Badge,
            tag = notice.Tag ?? notice.Kind,
        }, Json);

        var options = new Dictionary<string, object>
        {
            ["vapidDetails"] = new VapidDetails(_vapid.Subject, _vapid.PublicKey, _vapid.PrivateKey),
            // How long the push service keeps trying a phone that is off (seconds)
            ["TTL"] = notice.Urgent ? 6 * 3600 : 12 * 3600,
            // "high" lets an urgent message wake a phone that is saving battery
            ["headers"] = new Dictionary<string, object> { ["Urgency"] = notice.Urgent ? "high" : "normal" },
        };

        var sent = 0;
        foreach (var subscription in subscriptions)
        {
            try
            {
                await _client.SendNotificationAsync(
                    new WebPush.PushSubscription(subscription.Endpoint, subscription.P256dh, subscription.Auth),
                    payload, options, cancellationToken);
                subscription.LastSuccessAt = DateTime.UtcNow;
                sent++;
            }
            catch (WebPushException ex) when (ex.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.Gone)
            {
                _logger.LogInformation("Push subscription {Id} has expired; removing it.", subscription.Id);
                _db.PushSubscriptions.Remove(subscription);
            }
            catch (WebPushException ex)
            {
                _logger.LogWarning("Push service refused a message ({Status}) for subscription {Id}.", (int)ex.StatusCode, subscription.Id);
            }
            catch (HttpRequestException ex)
            {
                _logger.LogWarning(ex, "Could not reach the push service for subscription {Id}.", subscription.Id);
            }
        }

        await _db.SaveChangesAsync(cancellationToken);
        return sent;
    }
}
