using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;

namespace TheWay.Api.Services.Telegram;

/// <summary>
/// Collects the bot's messages by asking Telegram (getUpdates), for local
/// development where Telegram can't reach us. Staging and production will use
/// a webhook instead (Telegram calls our URL), so this only runs when
/// Telegram:Polling is true (appsettings.Development.json).
///
/// It is the getUpdates we ran by hand, in a loop:
///   ask (Telegram holds the request open up to 50 s until something arrives)
///   → handle each update → ask again with offset = last update_id + 1,
///   which confirms the handled ones so Telegram deletes them.
///
/// Only one server may poll a bot at a time: a second one gets 409 Conflict.
///
/// A hosted service lives as long as the app, but the database context is
/// "scoped" (one per unit of work), so each round creates its own scope,
/// like ReviewCleanupService does.
/// </summary>
public class TelegramPollingService : BackgroundService
{
    private const int WaitSeconds = 50;

    private readonly IServiceScopeFactory _scopes;
    private readonly TelegramSettings _settings;
    private readonly ILogger<TelegramPollingService> _logger;

    public TelegramPollingService(
        IServiceScopeFactory scopes, IOptions<TelegramSettings> settings, ILogger<TelegramPollingService> logger)
    {
        _scopes = scopes;
        _settings = settings.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_settings.Polling) return;
        if (!_settings.IsConfigured)
        {
            _logger.LogWarning("Telegram polling is on, but Telegram:BotToken/BotUsername are not set. The bot is off.");
            return;
        }

        _logger.LogInformation("Telegram: collecting messages for @{Bot} by polling.", _settings.BotUsername);
        long offset = 0;
        var retryDelay = TimeSpan.FromSeconds(5);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopes.CreateScope();
                var api = scope.ServiceProvider.GetRequiredService<TelegramApi>();
                var updates = await api.GetUpdatesAsync(offset, WaitSeconds, stoppingToken);
                retryDelay = TimeSpan.FromSeconds(5);

                foreach (var update in updates)
                {
                    // Move past it even if handling fails: one broken update must
                    // not block every message behind it forever
                    offset = update.UpdateId + 1;
                    try
                    {
                        using var updateScope = _scopes.CreateScope();
                        var handler = updateScope.ServiceProvider.GetRequiredService<TelegramUpdateHandler>();
                        await handler.HandleAsync(update, stoppingToken);
                    }
                    catch (Exception ex) when (ex is not OperationCanceledException)
                    {
                        _logger.LogError(ex, "Telegram update {UpdateId} could not be handled.", update.UpdateId);
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return; // the app is stopping
            }
            catch (TelegramApiException ex) when (ex.ErrorCode == 401)
            {
                _logger.LogError("Telegram rejected the bot token (401). Telegram polling stopped: set a new Telegram:BotToken and restart.");
                return;
            }
            catch (TelegramApiException ex) when (ex.ErrorCode == 409)
            {
                _logger.LogWarning(
                    "Telegram: another server is collecting this bot's messages ({Description}). Only one may; trying again in 30 s.",
                    ex.Description);
                if (!await DelayAsync(TimeSpan.FromSeconds(30), stoppingToken)) return;
            }
            catch (Exception ex)
            {
                var error = string.IsNullOrEmpty(_settings.BotToken) ? ex.Message : ex.Message.Replace(_settings.BotToken, "<token>");
                _logger.LogWarning("Telegram polling failed ({Error}); trying again in {Seconds} s.", error, retryDelay.TotalSeconds);
                if (!await DelayAsync(retryDelay, stoppingToken)) return;
                retryDelay = TimeSpan.FromSeconds(Math.Min(retryDelay.TotalSeconds * 2, 60));
            }
        }
    }

    /// <summary>Waits; false if the app is stopping.</summary>
    private static async Task<bool> DelayAsync(TimeSpan delay, CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(delay, stoppingToken);
            return true;
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }
}
