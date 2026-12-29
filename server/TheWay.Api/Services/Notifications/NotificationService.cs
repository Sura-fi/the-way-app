using Microsoft.EntityFrameworkCore;
using TheWay.Api.Data;
using TheWay.Api.Models.Domain;

namespace TheWay.Api.Services.Notifications;

/// <summary>
/// The one way the server tells a person something. Callers (controllers now;
/// the reminder scheduler, urgent messages and appointments later) only say WHO
/// and WHAT; this service decides HOW, using the person's choices and whether
/// they have the app open:
///
///   app open  → in-app message only (a phone notification would be a duplicate)
///   app closed → phone notification (and Telegram, once linked)
///   urgent / reminder / nudge / test → every channel they turned on (the app may
///                be open on a computer while the person is away from it)
///
/// Each channel is tried on its own: one failing (e.g. a push service is down)
/// never stops the others.
/// </summary>
public class NotificationService
{
    private readonly AppDbContext _db;
    private readonly IEnumerable<INotificationChannel> _channels;
    private readonly PresenceTracker _presence;
    private readonly ILogger<NotificationService> _logger;

    public NotificationService(
        AppDbContext db,
        IEnumerable<INotificationChannel> channels,
        PresenceTracker presence,
        ILogger<NotificationService> logger)
    {
        _db = db;
        _channels = channels;
        _presence = presence;
        _logger = logger;
    }

    /// <summary>
    /// Tells one person. Returns how many devices/chats each channel reached,
    /// e.g. { inApp: 1, push: 2 }. An inactive or unknown user gets nothing.
    /// </summary>
    public async Task<Dictionary<string, int>> SendAsync(
        Guid userId, Notice notice, Delivery delivery = Delivery.Auto, CancellationToken cancellationToken = default)
    {
        var result = new Dictionary<string, int>();
        var user = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId && u.IsActive)
            .Select(u => new { u.Id, u.Locale })
            .FirstOrDefaultAsync(cancellationToken);
        if (user == null) return result;

        var settings = await _db.NotificationSettings.AsNoTracking()
                           .FirstOrDefaultAsync(s => s.UserId == userId, cancellationToken)
                       ?? new NotificationSettings { UserId = userId }; // no row yet = the defaults
        var recipient = new Recipient(user.Id, user.Locale, _presence.IsOnline(userId), settings);
        var everywhere = delivery == Delivery.Everywhere || notice.Urgent;

        foreach (var channel in _channels.Where(c => c.Wants(recipient, everywhere)))
        {
            try
            {
                result[channel.Name] = await channel.SendAsync(recipient, notice, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Notification channel {Channel} failed for user {UserId}.", channel.Name, userId);
                result[channel.Name] = 0;
            }
        }
        return result;
    }

    /// <summary>
    /// Claims a once-only notification (e.g. "evening:2026-12-24" for this person):
    /// true the first time, false ever after. The unique (UserId, Key) index makes
    /// the database the referee, so two scheduler ticks, a restart, or two servers
    /// can't both win. Claim first, then send: at most once (a send that fails after
    /// the claim is not retried), never twice.
    /// </summary>
    public async Task<bool> TryClaimAsync(Guid userId, string key, CancellationToken cancellationToken = default)
    {
        var rows = await _db.Database.ExecuteSqlInterpolatedAsync(
            $"""
             INSERT INTO "NotificationLogs" ("Id", "UserId", "Key", "SentAt")
             VALUES ({Guid.NewGuid()}, {userId}, {key}, {DateTime.UtcNow})
             ON CONFLICT ("UserId", "Key") DO NOTHING
             """,
            cancellationToken);
        return rows == 1;
    }

    // ── Phone subscriptions ────────────────────────────

    /// <summary>
    /// Saves a browser's push subscription for this user. The address belongs to
    /// one browser, so if it was saved for someone else (another person signed in
    /// on this phone before), it moves to this user.
    /// </summary>
    public async Task SaveSubscriptionAsync(Guid userId, string endpoint, string p256dh, string auth)
    {
        for (var attempt = 0; ; attempt++)
        {
            var existing = await _db.PushSubscriptions.FirstOrDefaultAsync(s => s.Endpoint == endpoint);
            if (existing == null)
            {
                _db.PushSubscriptions.Add(new PushSubscription { UserId = userId, Endpoint = endpoint, P256dh = p256dh, Auth = auth });
            }
            else
            {
                existing.UserId = userId;
                existing.P256dh = p256dh;
                existing.Auth = auth;
            }

            try
            {
                await _db.SaveChangesAsync();
                return;
            }
            catch (DbUpdateException) when (attempt == 0)
            {
                // The same browser subscribed twice at once: the other request
                // inserted first (unique Endpoint). Try again as an update.
                _db.ChangeTracker.Clear();
            }
        }
    }

    /// <summary>Removes this browser's subscription (turned off, or signing out).</summary>
    public Task<int> RemoveSubscriptionAsync(Guid userId, string endpoint) =>
        _db.PushSubscriptions.Where(s => s.UserId == userId && s.Endpoint == endpoint).ExecuteDeleteAsync();

    public Task<int> CountSubscriptionsAsync(Guid userId) =>
        _db.PushSubscriptions.CountAsync(s => s.UserId == userId);

    // ── Settings ───────────────────────────────────────

    public async Task<NotificationSettings> GetSettingsAsync(Guid userId) =>
        await _db.NotificationSettings.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId)
        ?? new NotificationSettings { UserId = userId };

    /// <summary>Creates the settings row on first change, then updates it.</summary>
    public async Task<NotificationSettings> UpdateSettingsAsync(Guid userId, Action<NotificationSettings> change)
    {
        var settings = await _db.NotificationSettings.FirstOrDefaultAsync(s => s.UserId == userId);
        if (settings == null)
        {
            settings = new NotificationSettings { UserId = userId };
            _db.NotificationSettings.Add(settings);
        }
        change(settings);
        await _db.SaveChangesAsync();
        return settings;
    }
}
