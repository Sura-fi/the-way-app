using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Models.Dtos.Notifications;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Controllers;

/// <summary>
/// A person's notification setup: phone subscriptions, settings, and a test.
/// Used by God Children and the priest alike.
/// </summary>
[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly NotificationService _notifications;
    private readonly VapidSettings _vapid;

    public NotificationsController(NotificationService notifications, IOptions<VapidSettings> vapid)
    {
        _notifications = notifications;
        _vapid = vapid.Value;
    }

    // GET /api/notifications/vapid-key
    // The public key a browser needs to subscribe. 204 = phone notifications aren't set up on this server.
    [HttpGet("vapid-key")]
    public IActionResult GetVapidKey() =>
        _vapid.IsConfigured ? Ok(new { publicKey = _vapid.PublicKey }) : NoContent();

    // POST /api/notifications/subscription
    [HttpPost("subscription")]
    public async Task<IActionResult> Subscribe([FromBody] PushSubscriptionRequest request)
    {
        if (!PushEndpoints.IsAllowed(request.Endpoint))
            return BadRequest(new { message = "That isn't a push address from a known push service." });

        await _notifications.SaveSubscriptionAsync(UserId, request.Endpoint, request.Keys.P256dh, request.Keys.Auth);
        return NoContent();
    }

    // DELETE /api/notifications/subscription  (body: { endpoint })
    [HttpDelete("subscription")]
    public async Task<IActionResult> Unsubscribe([FromBody] PushUnsubscribeRequest request)
    {
        await _notifications.RemoveSubscriptionAsync(UserId, request.Endpoint);
        return NoContent();
    }

    // GET /api/notifications/settings
    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings() => Ok(await BuildSettingsAsync());

    // PUT /api/notifications/settings
    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateNotificationSettingsRequest request)
    {
        await _notifications.UpdateSettingsAsync(UserId, s =>
        {
            if (request.PushEnabled.HasValue) s.PushEnabled = request.PushEnabled.Value;
        });
        return Ok(await BuildSettingsAsync());
    }

    // POST /api/notifications/test
    // Sends a test to every channel this person turned on, even while the app is open.
    // Returns how many devices each channel reached: { inApp: 1, push: 2 }.
    [HttpPost("test")]
    public async Task<IActionResult> SendTest()
    {
        var notice = new Notice(
            Kind: "test",
            Title: new LocalizedText("የሙከራ ማሳወቂያ", "Test notification"),
            Body: new LocalizedText("ማሳወቂያዎች በትክክል እየሠሩ ናቸው።", "Notifications are working."),
            Url: User.IsInRole("Priest") ? "/dashboard/profile" : "/me/settings");
        var reached = await _notifications.SendAsync(UserId, notice, Delivery.Everywhere);
        return Ok(reached);
    }

    private async Task<NotificationSettingsResponse> BuildSettingsAsync()
    {
        var settings = await _notifications.GetSettingsAsync(UserId);
        return new NotificationSettingsResponse
        {
            PushEnabled = settings.PushEnabled,
            PushDevices = await _notifications.CountSubscriptionsAsync(UserId),
            PushAvailable = _vapid.IsConfigured,
            TelegramLinked = settings.TelegramChatId != null,
        };
    }

    // [Authorize] guarantees the claim
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
