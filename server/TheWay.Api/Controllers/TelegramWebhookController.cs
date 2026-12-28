using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Services.Telegram;

namespace TheWay.Api.Controllers;

/// <summary>
/// Where Telegram delivers the bot's messages on staging and production (the
/// webhook registered by TelegramWebhookRegistration). Locally the same updates
/// arrive by polling instead; both hand them to TelegramUpdateHandler.
///
/// There is no login here: the caller is Telegram's server, not a user. What
/// proves it's Telegram is the shared secret: we gave it to Telegram in
/// setWebhook, and Telegram sends it back in the X-Telegram-Bot-Api-Secret-Token
/// header. Anyone else gets 401.
/// </summary>
[ApiController]
[Route("api/telegram")]
[AllowAnonymous]
public class TelegramWebhookController : ControllerBase
{
    private const string SecretHeader = "X-Telegram-Bot-Api-Secret-Token";

    private readonly TelegramSettings _settings;
    private readonly TelegramUpdateHandler _handler;
    private readonly ILogger<TelegramWebhookController> _logger;

    public TelegramWebhookController(
        IOptions<TelegramSettings> settings, TelegramUpdateHandler handler, ILogger<TelegramWebhookController> logger)
    {
        _settings = settings.Value;
        _handler = handler;
        _logger = logger;
    }

    // POST /api/telegram/webhook   (called by Telegram, never by the app)
    [HttpPost("webhook")]
    [RequestSizeLimit(1_000_000)] // an update is a few KB
    public async Task<IActionResult> Receive(CancellationToken cancellationToken)
    {
        if (!_settings.WebhookEnabled) return NotFound();
        if (!SecretMatches(Request.Headers[SecretHeader].ToString())) return Unauthorized();

        TelegramUpdate? update;
        try
        {
            // Telegram's JSON is snake_case (update_id), unlike our own API's camelCase
            update = await JsonSerializer.DeserializeAsync<TelegramUpdate>(Request.Body, TelegramApi.Json, cancellationToken);
        }
        catch (JsonException)
        {
            return BadRequest();
        }
        if (update == null) return BadRequest();

        try
        {
            await _handler.HandleAsync(update, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Still answer 200: anything else makes Telegram send the same update
            // again and again, and a broken update would block the ones behind it
            _logger.LogError(ex, "Telegram update {UpdateId} could not be handled.", update.UpdateId);
        }
        return Ok();
    }

    /// <summary>
    /// Compares in constant time: a plain == stops at the first wrong character,
    /// so how long it takes would hint how much of a guess was right.
    /// </summary>
    private bool SecretMatches(string given) =>
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(given), Encoding.UTF8.GetBytes(_settings.WebhookSecret));
}
