namespace TheWay.Api.Configuration;

/// <summary>
/// The Telegram bot. BotToken is the bot's password: whoever has it can send
/// messages as the bot and read what people send it.
///
/// Secrets: never in appsettings.json. Production: env vars Telegram__BotToken,
/// Telegram__BotUsername. Local: dotnet user-secrets. Each environment has its
/// own bot (test bot locally, the client's bot in production), for the same
/// reason each has its own database.
/// Missing values only turn Telegram off; the rest of the app runs.
/// </summary>
public class TelegramSettings
{
    public const string SectionName = "Telegram";

    public string BotToken { get; set; } = string.Empty;
    /// <summary>Without the @, e.g. theway_bot. Used in the t.me link.</summary>
    public string BotUsername { get; set; } = string.Empty;

    /// <summary>
    /// Collect the bot's messages by asking Telegram (getUpdates, "polling")
    /// instead of Telegram calling us (a webhook needs a public HTTPS address).
    /// On in Development. Only ONE server may poll a bot at a time.
    /// </summary>
    public bool Polling { get; set; }

    /// <summary>
    /// Staging and production: the public address Telegram should call with the
    /// bot's messages, e.g. https://api.example.com/api/telegram/webhook. When it's
    /// set (and Polling is off) the server registers it with Telegram at startup.
    /// Never set it locally: a bot with a webhook can't be polled.
    /// </summary>
    public string? WebhookUrl { get; set; }

    /// <summary>
    /// A random password Telegram sends back in the X-Telegram-Bot-Api-Secret-Token
    /// header on every webhook call, so a stranger who finds the URL can't pretend
    /// to be Telegram. 1–256 characters: A–Z, a–z, 0–9, _ and -.
    /// </summary>
    public string WebhookSecret { get; set; } = string.Empty;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(BotToken) && !string.IsNullOrWhiteSpace(BotUsername);

    /// <summary>The webhook endpoint accepts calls only with a bot and a secret to check them against.</summary>
    public bool WebhookEnabled => IsConfigured && IsValidSecret(WebhookSecret);

    public static bool IsValidSecret(string? secret) =>
        secret is { Length: >= 1 and <= 256 } && secret.All(c => char.IsAsciiLetterOrDigit(c) || c is '_' or '-');
}
