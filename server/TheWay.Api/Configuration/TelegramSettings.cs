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

    public bool IsConfigured => !string.IsNullOrWhiteSpace(BotToken) && !string.IsNullOrWhiteSpace(BotUsername);
}
