using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Models.Dtos.Notifications;
using TheWay.Api.Services.Notifications;
using TheWay.Api.Services.Telegram;

namespace TheWay.Api.Controllers;

/// <summary>
/// A person's notification setup: phone subscriptions, Telegram, settings, and a test.
/// Used by God Children and the priest alike.
/// </summary>
[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly NotificationService _notifications;
    private readonly TelegramLinkService _telegramLinks;
    private readonly TelegramApi _telegram;
    private readonly VapidSettings _vapid;
    private readonly TelegramSettings _telegramSettings;

    public NotificationsController(
        NotificationService notifications,
        TelegramLinkService telegramLinks,
        TelegramApi telegram,
        IOptions<VapidSettings> vapid,
        IOptions<TelegramSettings> telegramSettings)
    {
        _notifications = notifications;
        _telegramLinks = telegramLinks;
        _telegram = telegram;
        _vapid = vapid.Value;
        _telegramSettings = telegramSettings.Value;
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

    // POST /api/notifications/telegram/link
    // A one-time link (10 minutes) that opens the bot; tapping Start there links this account.
    // 404 = Telegram isn't set up on this server.
    [HttpPost("telegram/link")]
    public async Task<IActionResult> CreateTelegramLink()
    {
        if (!_telegramSettings.IsConfigured) return NotFound(new { message = "Telegram isn't set up on this server." });
        var (url, expiresAt) = await _telegramLinks.CreateLinkAsync(UserId);
        return Ok(new { url, expiresAt });
    }

    // DELETE /api/notifications/telegram
    // Unlinks Telegram; the bot says so in the chat, so nobody wonders why messages stopped.
    [HttpDelete("telegram")]
    public async Task<IActionResult> UnlinkTelegram()
    {
        var chatId = await _telegramLinks.UnlinkUserAsync(UserId);
        if (chatId != null)
        {
            var locale = await _telegramLinks.LocaleOfUserAsync(UserId);
            await _telegram.SendMessageAsync(chatId.Value, TelegramApi.Html(TelegramTexts.DisconnectedInApp.For(locale)));
        }
        return NoContent();
    }

    // GET /api/notifications/settings
    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings() => Ok(await BuildSettingsAsync());

    // PUT /api/notifications/settings
    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateNotificationSettingsRequest request)
    {
        // The morning window is 3 hours and the evening one runs to midnight, so
        // morning stays before noon and evening after it: no window crosses midnight.
        TimeOnly? morning = null, evening = null;
        if (request.MorningTime != null)
        {
            morning = ParseTime(request.MorningTime);
            if (morning >= Noon) return BadRequest(new { message = "The morning reminder must be before 12:00." });
        }
        if (request.EveningTime != null)
        {
            evening = ParseTime(request.EveningTime);
            if (evening < Noon) return BadRequest(new { message = "The evening reminder must be at 12:00 or later." });
        }

        await _notifications.UpdateSettingsAsync(UserId, s =>
        {
            if (request.PushEnabled.HasValue) s.PushEnabled = request.PushEnabled.Value;
            if (request.MorningEnabled.HasValue) s.MorningEnabled = request.MorningEnabled.Value;
            if (morning.HasValue) s.MorningTime = morning.Value;
            if (request.EveningEnabled.HasValue) s.EveningEnabled = request.EveningEnabled.Value;
            if (evening.HasValue) s.EveningTime = evening.Value;
        });
        return Ok(await BuildSettingsAsync());
    }

    private static readonly TimeOnly Noon = new(12, 0);

    // [RegularExpression] on the request already guarantees "HH:mm".
    private static TimeOnly ParseTime(string hhmm) =>
        TimeOnly.ParseExact(hhmm, "HH:mm", CultureInfo.InvariantCulture);

    private static string FormatTime(TimeOnly time) =>
        time.ToString("HH:mm", CultureInfo.InvariantCulture);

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
            TelegramAvailable = _telegramSettings.IsConfigured,
            TelegramBot = _telegramSettings.IsConfigured ? _telegramSettings.BotUsername : null,
            MorningEnabled = settings.MorningEnabled,
            MorningTime = FormatTime(settings.MorningTime),
            EveningEnabled = settings.EveningEnabled,
            EveningTime = FormatTime(settings.EveningTime),
        };
    }

    // [Authorize] guarantees the claim
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
