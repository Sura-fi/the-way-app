using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;

namespace TheWay.Api.Services.Telegram;

/// <summary>
/// The few Telegram Bot API calls we use, over plain HTTPS (no library). Every
/// call is the same shape, the one we tried by hand with curl:
///
///   POST https://api.telegram.org/bot&lt;token&gt;/&lt;method&gt;   (JSON body)
///   → { "ok": true, "result": … }
///   → { "ok": false, "error_code": 403, "description": "Forbidden: bot was blocked by the user" }
///
/// The token is inside every URL, so this client's request logging is switched
/// off (Program.cs) and nothing here ever logs a URL.
/// </summary>
public class TelegramApi
{
    // Telegram's JSON uses snake_case: update_id, chat_id, parse_mode… (also used
    // to read the updates Telegram posts to our webhook)
    public static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly HttpClient _http;
    private readonly TelegramSettings _settings;
    private readonly ILogger<TelegramApi> _logger;

    public TelegramApi(HttpClient http, IOptions<TelegramSettings> settings, ILogger<TelegramApi> logger)
    {
        _http = http;
        _settings = settings.Value;
        _logger = logger;
    }

    /// <summary>
    /// Sends a message (HTML: &lt;b&gt;, &lt;a href&gt;; text must be escaped with
    /// <see cref="Html"/>). A button, if given, must link to a public https address:
    /// Telegram refuses localhost on buttons.
    /// </summary>
    public async Task<TelegramSendResult> SendMessageAsync(
        long chatId, string html, TelegramButton? button = null, CancellationToken cancellationToken = default)
    {
        var request = new
        {
            ChatId = chatId,
            Text = html,
            ParseMode = "HTML",
            LinkPreviewOptions = new { IsDisabled = true },
            ReplyMarkup = button == null ? null : new
            {
                InlineKeyboard = new[] { new[] { new { button.Text, button.Url } } },
            },
        };

        for (var attempt = 0; ; attempt++)
        {
            TelegramResponse<JsonElement> response;
            try
            {
                response = await CallAsync<JsonElement>("sendMessage", request, TimeSpan.FromSeconds(15), cancellationToken);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException
                                       && !cancellationToken.IsCancellationRequested)
            {
                _logger.LogWarning("Could not reach Telegram to send a message: {Error}", Redact(ex.Message));
                return TelegramSendResult.Failed;
            }

            if (response.Ok) return TelegramSendResult.Sent;

            switch (response.ErrorCode)
            {
                // 403: the person blocked the bot or deleted their account.
                // 400 "chat not found": the chat no longer exists.
                case 403:
                case 400 when response.Description?.Contains("chat not found", StringComparison.OrdinalIgnoreCase) == true:
                    return TelegramSendResult.ChatGone;

                // 429: too many messages too fast (Telegram allows about 30 a
                // second overall, 1 a second per chat). Wait as told, once.
                case 429 when attempt == 0 && response.Parameters?.RetryAfter is int wait and <= 5:
                    await Task.Delay(TimeSpan.FromSeconds(wait), cancellationToken);
                    continue;

                default:
                    _logger.LogWarning("Telegram refused a message ({Code}: {Description}).", response.ErrorCode, response.Description);
                    return TelegramSendResult.Failed;
            }
        }
    }

    /// <summary>
    /// Long polling: asks Telegram for new updates and waits up to
    /// <paramref name="waitSeconds"/> for one to arrive (instead of asking again
    /// and again). Passing offset = last update_id + 1 confirms everything before
    /// it, and Telegram deletes those.
    /// </summary>
    public async Task<TelegramUpdate[]> GetUpdatesAsync(long offset, int waitSeconds, CancellationToken cancellationToken)
    {
        var request = new { Offset = offset, Timeout = waitSeconds, AllowedUpdates = new[] { "message", "my_chat_member" } };
        var response = await CallAsync<TelegramUpdate[]>(
            "getUpdates", request, TimeSpan.FromSeconds(waitSeconds + 15), cancellationToken);
        if (!response.Ok) throw new TelegramApiException(response.ErrorCode, response.Description);
        return response.Result ?? Array.Empty<TelegramUpdate>();
    }

    /// <summary>
    /// Tells Telegram to deliver the bot's messages to <paramref name="url"/> (a
    /// webhook) instead of waiting to be asked. Telegram then sends
    /// <paramref name="secret"/> back in a header on every call. Calling it again
    /// with the same values is harmless: Telegram just replaces the old setting.
    /// </summary>
    public async Task SetWebhookAsync(string url, string secret, CancellationToken cancellationToken)
    {
        var request = new
        {
            Url = url,
            SecretToken = secret,
            AllowedUpdates = new[] { "message", "my_chat_member" },
        };
        var response = await CallAsync<bool>("setWebhook", request, TimeSpan.FromSeconds(15), cancellationToken);
        if (!response.Ok) throw new TelegramApiException(response.ErrorCode, response.Description);
    }

    private async Task<TelegramResponse<T>> CallAsync<T>(
        string method, object body, TimeSpan timeout, CancellationToken cancellationToken)
    {
        using var timeoutSource = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutSource.CancelAfter(timeout);

        // Relative to BaseAddress https://api.telegram.org/ (Program.cs). The leading
        // "/" matters: "bot123:abc/…" alone would be read as a URL with the scheme "bot123:".
        using var response = await _http.PostAsJsonAsync($"/bot{_settings.BotToken}/{method}", body, Json, timeoutSource.Token);
        // Telegram answers errors with the same JSON shape, so read the body whatever the status
        return await response.Content.ReadFromJsonAsync<TelegramResponse<T>>(Json, timeoutSource.Token)
               ?? new TelegramResponse<T> { ErrorCode = (int)response.StatusCode, Description = "Empty response" };
    }

    /// <summary>Error text with the token blanked out, in case an error message ever quotes the URL.</summary>
    public string Redact(string text) =>
        string.IsNullOrEmpty(_settings.BotToken) ? text : text.Replace(_settings.BotToken, "<token>");

    /// <summary>Escapes text for parse_mode HTML (only &amp;, &lt;, &gt; and " matter).</summary>
    public static string Html(string text) =>
        text.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;");
}

public enum TelegramSendResult
{
    Sent,
    /// <summary>The person blocked the bot or the chat is gone: stop sending there.</summary>
    ChatGone,
    Failed,
}

public record TelegramButton(string Text, string Url);

public class TelegramApiException : Exception
{
    public int ErrorCode { get; }
    public string? Description { get; }

    public TelegramApiException(int errorCode, string? description)
        : base($"Telegram error {errorCode}: {description}")
    {
        ErrorCode = errorCode;
        Description = description;
    }
}

// ── The parts of Telegram's JSON we read (everything else is ignored) ──

public class TelegramResponse<T>
{
    public bool Ok { get; set; }
    public T? Result { get; set; }
    public int ErrorCode { get; set; }
    public string? Description { get; set; }
    public TelegramResponseParameters? Parameters { get; set; }
}

public class TelegramResponseParameters
{
    public int? RetryAfter { get; set; }
}

/// <summary>One update: a message to the bot, or a change in the bot's place in a chat (blocked / unblocked).</summary>
public class TelegramUpdate
{
    public long UpdateId { get; set; }
    public TelegramMessage? Message { get; set; }
    public TelegramChatMemberUpdated? MyChatMember { get; set; }
}

public class TelegramMessage
{
    public long MessageId { get; set; }
    public TelegramUser? From { get; set; }
    public TelegramChat Chat { get; set; } = new();
    public string? Text { get; set; }
}

public class TelegramUser
{
    public long Id { get; set; }
    public bool IsBot { get; set; }
    public string? LanguageCode { get; set; }
}

public class TelegramChat
{
    /// <summary>64-bit: Telegram ids can be larger than an int.</summary>
    public long Id { get; set; }
    /// <summary>"private" for a one-to-one chat with the bot; also "group", "supergroup", "channel".</summary>
    public string Type { get; set; } = string.Empty;
}

public class TelegramChatMemberUpdated
{
    public TelegramChat Chat { get; set; } = new();
    public TelegramChatMember NewChatMember { get; set; } = new();
}

public class TelegramChatMember
{
    /// <summary>"kicked" when the person blocks the bot, "member" when they start or unblock it.</summary>
    public string Status { get; set; } = string.Empty;
}
