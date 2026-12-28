using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Services.Telegram;

namespace TheWay.Api.Services.Notifications;

/// <summary>
/// Telegram: a message from the bot in the person's linked chat. It works on any
/// phone with Telegram, including the older phones and iPhones where Web Push
/// can't, which makes it the reliable channel.
///
/// Same rule as phone notifications: when the app is open, the in-app message
/// is enough; urgent and test messages go everywhere.
/// If Telegram says the chat is gone (the person blocked the bot), it's unlinked.
/// </summary>
public class TelegramChannel : INotificationChannel
{
    private readonly TelegramApi _api;
    private readonly TelegramLinkService _links;
    private readonly TelegramSettings _settings;
    private readonly AppLinks _app;
    private readonly ILogger<TelegramChannel> _logger;

    public TelegramChannel(
        TelegramApi api,
        TelegramLinkService links,
        IOptions<TelegramSettings> settings,
        IOptions<AppLinks> app,
        ILogger<TelegramChannel> logger)
    {
        _api = api;
        _links = links;
        _settings = settings.Value;
        _app = app.Value;
        _logger = logger;
    }

    public string Name => "telegram";

    public bool Wants(Recipient recipient, bool everywhere) =>
        _settings.IsConfigured && recipient.Settings.TelegramChatId != null && (everywhere || !recipient.Online);

    public async Task<int> SendAsync(Recipient recipient, Notice notice, CancellationToken cancellationToken)
    {
        var chatId = recipient.Settings.TelegramChatId!.Value;
        var locale = recipient.Locale;
        // A private body (an urgent message's text) never goes into the Telegram chat.
        var body = notice.Sensitive ? TelegramTexts.OpenToRead : notice.Body;
        var html = $"{(notice.Urgent ? "🚨 " : "")}<b>{TelegramApi.Html(notice.Title.For(locale))}</b>\n" +
                   TelegramApi.Html(body.For(locale));

        // An "Open" button needs a public https address (Telegram refuses
        // localhost on buttons); on a developer's computer it's a text link.
        TelegramButton? button = null;
        var openText = TelegramTexts.Open.For(locale);
        if (!string.IsNullOrWhiteSpace(_app.PublicUrl) && !string.IsNullOrWhiteSpace(notice.Url))
        {
            var url = _app.Absolute(notice.Url);
            if (url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                button = new TelegramButton(openText, url);
            else
                html += $"\n\n<a href=\"{TelegramApi.Html(url)}\">{TelegramApi.Html(openText)}</a>";
        }

        switch (await _api.SendMessageAsync(chatId, html, button, cancellationToken))
        {
            case TelegramSendResult.Sent:
                return 1;
            case TelegramSendResult.ChatGone:
                _logger.LogInformation("User {UserId} blocked the bot or left Telegram; unlinking.", recipient.UserId);
                await _links.UnlinkChatAsync(chatId);
                return 0;
            default:
                return 0;
        }
    }
}
