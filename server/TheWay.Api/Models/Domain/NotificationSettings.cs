namespace TheWay.Api.Models.Domain;

/// <summary>
/// A person's notification choices: one row per user, created the first time
/// they open their notification settings (missing row = the defaults below).
///
/// Phase 5 uses PushEnabled. The reminder times are filled in by Phase 6
/// (daily reminders) and the Telegram fields by the Telegram bot.
/// Times are the person's own local time (see UserClock).
/// </summary>
public class NotificationSettings
{
    public Guid UserId { get; set; } // primary key: one row per user

    /// <summary>Send phone notifications to this person's subscribed browsers.</summary>
    public bool PushEnabled { get; set; } = true;

    public bool MorningEnabled { get; set; } = true;
    public TimeOnly MorningTime { get; set; } = new(7, 0);
    public bool EveningEnabled { get; set; } = true;
    public TimeOnly EveningTime { get; set; } = new(20, 0);

    /// <summary>The Telegram chat linked to this person, or null.</summary>
    public long? TelegramChatId { get; set; }
    /// <summary>One-time code in the "connect Telegram" link, until it's used or expires.</summary>
    public string? TelegramLinkToken { get; set; }
    public DateTime? TelegramLinkExpiresAt { get; set; }

    public User User { get; set; } = null!;
}
