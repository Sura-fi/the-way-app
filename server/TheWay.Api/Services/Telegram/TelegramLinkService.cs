using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Data;
using TheWay.Api.Models.Domain;

namespace TheWay.Api.Services.Telegram;

/// <summary>
/// Linking a Telegram chat to an account, with a one-time code:
///
///   1. In the app (logged in), the person taps "Connect Telegram". We make a
///      random code and give back the link t.me/&lt;bot&gt;?start=&lt;code&gt;.
///   2. Telegram opens the bot; tapping Start sends us "/start &lt;code&gt;" from
///      their chat.
///   3. We find whose code it is and save that chat's id for them.
///
/// The code proves the chat belongs to whoever was logged in at step 1 (an
/// email address would prove nothing: anyone can type anyone's email). It works
/// once and for 10 minutes, so a forwarded or screenshotted link is useless.
/// Only its SHA-256 hash is stored, like a password: someone who reads the
/// database can't use a code that is still waiting.
/// </summary>
public class TelegramLinkService
{
    public static readonly TimeSpan LinkLifetime = TimeSpan.FromMinutes(10);

    private readonly AppDbContext _db;
    private readonly TelegramSettings _settings;

    public TelegramLinkService(AppDbContext db, IOptions<TelegramSettings> settings)
    {
        _db = db;
        _settings = settings.Value;
    }

    /// <summary>A new link for this person; any earlier unused link stops working.</summary>
    public async Task<(string Url, DateTime ExpiresAt)> CreateLinkAsync(Guid userId)
    {
        // 24 random bytes → 32 characters of A–Z a–z 0–9 - _ (what Telegram allows in a start link)
        var code = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(24));
        var expiresAt = DateTime.UtcNow + LinkLifetime;

        var settings = await GetOrCreateSettingsAsync(userId);
        settings.TelegramLinkToken = Hash(code);
        settings.TelegramLinkExpiresAt = expiresAt;
        await _db.SaveChangesAsync();

        return ($"https://t.me/{_settings.BotUsername}?start={code}", expiresAt);
    }

    /// <summary>
    /// "/start &lt;code&gt;" arrived from a chat. Links the chat to the code's owner
    /// and returns them, or null if the code is unknown, expired or already used.
    /// </summary>
    public async Task<LinkedPerson?> CompleteLinkAsync(string code, long chatId)
    {
        if (code.Length is < 16 or > 64) return null;

        var hash = Hash(code);
        var settings = await _db.NotificationSettings
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.TelegramLinkToken == hash);
        if (settings == null) return null;

        // Used now, whatever happens next: a code never works twice
        settings.TelegramLinkToken = null;
        var valid = settings.TelegramLinkExpiresAt > DateTime.UtcNow && settings.User.IsActive;
        settings.TelegramLinkExpiresAt = null;

        if (valid)
        {
            // One chat belongs to one account. If this chat was linked to another
            // account (two accounts, one person), it moves here, like a shared
            // phone's push subscription.
            await _db.NotificationSettings
                .Where(s => s.TelegramChatId == chatId && s.UserId != settings.UserId)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.TelegramChatId, (long?)null));
            settings.TelegramChatId = chatId;
        }

        await _db.SaveChangesAsync();
        return valid ? new LinkedPerson(settings.UserId, settings.User.Locale) : null;
    }

    /// <summary>The person unlinked in the app. Returns the chat they had, to say goodbye there.</summary>
    public async Task<long?> UnlinkUserAsync(Guid userId)
    {
        var settings = await _db.NotificationSettings.FirstOrDefaultAsync(s => s.UserId == userId);
        var chatId = settings?.TelegramChatId;
        if (settings == null || chatId == null) return null;

        settings.TelegramChatId = null;
        await _db.SaveChangesAsync();
        return chatId;
    }

    /// <summary>The chat sent /stop, blocked the bot, or no longer exists.</summary>
    public Task<int> UnlinkChatAsync(long chatId) =>
        _db.NotificationSettings
            .Where(s => s.TelegramChatId == chatId)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.TelegramChatId, (long?)null));

    /// <summary>The language of the account linked to this chat, or null if none is.</summary>
    public Task<string?> LocaleOfChatAsync(long chatId) =>
        _db.NotificationSettings
            .Where(s => s.TelegramChatId == chatId)
            .Select(s => s.User.Locale)
            .FirstOrDefaultAsync();

    /// <summary>A person's app language ("am" | "en").</summary>
    public async Task<string> LocaleOfUserAsync(Guid userId) =>
        await _db.Users.Where(u => u.Id == userId).Select(u => u.Locale).FirstOrDefaultAsync() ?? "am";

    private async Task<NotificationSettings> GetOrCreateSettingsAsync(Guid userId)
    {
        var settings = await _db.NotificationSettings.FirstOrDefaultAsync(s => s.UserId == userId);
        if (settings != null) return settings;
        settings = new NotificationSettings { UserId = userId };
        _db.NotificationSettings.Add(settings);
        return settings;
    }

    // 64 hex characters: fits the TelegramLinkToken column exactly
    private static string Hash(string code) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code)));
}

public record LinkedPerson(Guid UserId, string Locale);
