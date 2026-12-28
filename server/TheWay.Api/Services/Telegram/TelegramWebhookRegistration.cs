using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;

namespace TheWay.Api.Services.Telegram;

/// <summary>
/// Staging and production: at startup, tells Telegram where to deliver the bot's
/// messages (setWebhook with our public URL and the shared secret). This is the
/// opposite of TelegramPollingService: there we ask Telegram ("pull"); here
/// Telegram calls us ("push"), so no long-running request is held open.
///
/// Runs only when Telegram:WebhookUrl is set and polling is off, and never
/// without a valid secret: an unprotected webhook would let anyone who learns
/// the URL post fake messages "from Telegram". Registering again on every start
/// is harmless (Telegram replaces the old setting) and repairs a webhook someone
/// changed by hand.
/// </summary>
public class TelegramWebhookRegistration : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly TelegramSettings _settings;
    private readonly ILogger<TelegramWebhookRegistration> _logger;

    public TelegramWebhookRegistration(
        IServiceScopeFactory scopes, IOptions<TelegramSettings> settings, ILogger<TelegramWebhookRegistration> logger)
    {
        _scopes = scopes;
        _settings = settings.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (_settings.Polling || string.IsNullOrWhiteSpace(_settings.WebhookUrl)) return;
        if (!_settings.IsConfigured)
        {
            _logger.LogWarning("Telegram:WebhookUrl is set, but Telegram:BotToken/BotUsername are not. The bot is off.");
            return;
        }
        if (!TelegramSettings.IsValidSecret(_settings.WebhookSecret))
        {
            _logger.LogError(
                "Telegram:WebhookUrl is set, but Telegram:WebhookSecret is missing or invalid (1–256 of A–Z a–z 0–9 _ -). " +
                "The webhook was not registered.");
            return;
        }
        if (!Uri.TryCreate(_settings.WebhookUrl, UriKind.Absolute, out var url) || url.Scheme != Uri.UriSchemeHttps)
        {
            _logger.LogError("Telegram:WebhookUrl must be a public https address. The webhook was not registered.");
            return;
        }

        // Telegram may be briefly unreachable while the server starts: try a few times
        var delay = TimeSpan.FromSeconds(5);
        for (var attempt = 1; attempt <= 5 && !stoppingToken.IsCancellationRequested; attempt++)
        {
            using var scope = _scopes.CreateScope();
            var api = scope.ServiceProvider.GetRequiredService<TelegramApi>();
            try
            {
                await api.SetWebhookAsync(url.ToString(), _settings.WebhookSecret, stoppingToken);
                _logger.LogInformation("Telegram: messages for @{Bot} now arrive at {Url}.", _settings.BotUsername, url);
                return;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (TelegramApiException ex) when (ex.ErrorCode is 400 or 401)
            {
                // A wrong token or a URL Telegram refuses won't fix itself by retrying
                _logger.LogError("Telegram refused the webhook ({Code}: {Description}).", ex.ErrorCode, ex.Description);
                return;
            }
            catch (Exception ex)
            {
                _logger.LogWarning("Could not register the Telegram webhook (attempt {Attempt}): {Error}", attempt, api.Redact(ex.Message));
            }

            try { await Task.Delay(delay, stoppingToken); }
            catch (OperationCanceledException) { return; }
            delay *= 2;
        }
    }
}
