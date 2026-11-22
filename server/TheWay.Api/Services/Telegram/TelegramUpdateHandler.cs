using Microsoft.AspNetCore.SignalR;
using TheWay.Api.Hubs;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Telegram;

/// <summary>
/// The bot's "brain": what happens when one update arrives. The bot itself is
/// only an account; without this, it never answers (as we saw with /getMe).
///
///   /start &lt;code&gt;  link this chat to the account that made the code
///   /start          (no code) say hello and how to connect
///   /stop           unlink this chat
///   anything else   say what the bot is for
///   blocked the bot unlink (Telegram tells us with a my_chat_member update)
///
/// Updates can arrive twice (Telegram resends until confirmed), so every step
/// is safe to repeat: a used code just answers "expired or already used".
/// Only private chats count; the bot ignores groups.
/// </summary>
public class TelegramUpdateHandler
{
    private readonly TelegramApi _api;
    private readonly TelegramLinkService _links;
    private readonly IHubContext<QuoteHub> _hub;
    private readonly ILogger<TelegramUpdateHandler> _logger;

    public TelegramUpdateHandler(
        TelegramApi api, TelegramLinkService links, IHubContext<QuoteHub> hub, ILogger<TelegramUpdateHandler> logger)
    {
        _api = api;
        _links = links;
        _hub = hub;
        _logger = logger;
    }

    public async Task HandleAsync(TelegramUpdate update, CancellationToken cancellationToken)
    {
        // The person blocked the bot: stop sending there
        if (update.MyChatMember is { Chat.Type: "private" } change && change.NewChatMember.Status == "kicked")
        {
            if (await _links.UnlinkChatAsync(change.Chat.Id) > 0)
                _logger.LogInformation("A Telegram chat blocked the bot; unlinked it.");
            return;
        }

        var message = update.Message;
        if (message?.Text == null || message.Chat.Type != "private" || message.From?.IsBot == true) return;

        var chatId = message.Chat.Id;
        var (command, argument) = ParseCommand(message.Text);

        switch (command)
        {
            case "/start" when argument != null:
                var person = await _links.CompleteLinkAsync(argument, chatId);
                if (person == null)
                {
                    await ReplyAsync(chatId, TelegramTexts.LinkInvalid, await _links.LocaleOfChatAsync(chatId), cancellationToken);
                    return;
                }
                _logger.LogInformation("Telegram linked for user {UserId}.", person.UserId);
                await ReplyAsync(chatId, TelegramTexts.Linked, person.Locale, cancellationToken);
                // The settings screen is waiting for this: it turns to "Connected" at once
                await _hub.Clients.User(person.UserId.ToString()).SendAsync("TelegramLinked", cancellationToken);
                return;

            case "/stop":
                var locale = await _links.LocaleOfChatAsync(chatId);
                var unlinked = await _links.UnlinkChatAsync(chatId) > 0;
                await ReplyAsync(chatId, unlinked ? TelegramTexts.Stopped : TelegramTexts.NotLinked, locale, cancellationToken);
                return;

            default:
                var linkedLocale = await _links.LocaleOfChatAsync(chatId);
                await ReplyAsync(chatId, linkedLocale == null ? TelegramTexts.Welcome : TelegramTexts.AlreadyLinked,
                    linkedLocale, cancellationToken);
                return;
        }
    }

    private Task ReplyAsync(long chatId, LocalizedText text, string? locale, CancellationToken cancellationToken) =>
        _api.SendMessageAsync(chatId, TelegramApi.Html(TelegramTexts.For(text, locale)), cancellationToken: cancellationToken);

    /// <summary>
    /// "/start abc" → ("/start", "abc"); "/stop@theway_bot" → ("/stop", null);
    /// "hello" → ("hello", null). Commands are case-insensitive.
    /// </summary>
    private static (string Command, string? Argument) ParseCommand(string text)
    {
        var parts = text.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0) return (string.Empty, null);
        var command = parts[0].Split('@')[0].ToLowerInvariant();
        return (command, parts.Length > 1 ? parts[1] : null);
    }
}
