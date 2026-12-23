using System.ComponentModel.DataAnnotations;

namespace TheWay.Api.Models.Dtos.Notifications;

/// <summary>A browser's push subscription, as PushSubscription.toJSON() gives it.</summary>
public class PushSubscriptionRequest
{
    [Required, MaxLength(1000)]
    public string Endpoint { get; set; } = string.Empty;

    [Required]
    public PushKeys Keys { get; set; } = new();
}

public class PushKeys
{
    [Required, MaxLength(200)]
    public string P256dh { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Auth { get; set; } = string.Empty;
}

public class PushUnsubscribeRequest
{
    [Required, MaxLength(1000)]
    public string Endpoint { get; set; } = string.Empty;
}

public class NotificationSettingsResponse
{
    public bool PushEnabled { get; set; }
    /// <summary>How many browsers/phones of this person are subscribed.</summary>
    public int PushDevices { get; set; }
    /// <summary>Whether the server can send phone notifications at all (VAPID keys set).</summary>
    public bool PushAvailable { get; set; }
    public bool TelegramLinked { get; set; }
    /// <summary>Whether this server has a Telegram bot at all.</summary>
    public bool TelegramAvailable { get; set; }
    /// <summary>The bot's username (no @), so people can check messages come from the real bot.</summary>
    public string? TelegramBot { get; set; }

    // Daily reminders (god children), in the person's own local time, "HH:mm".
    public bool MorningEnabled { get; set; }
    public string MorningTime { get; set; } = "07:00";
    public bool EveningEnabled { get; set; }
    public string EveningTime { get; set; } = "20:00";
}

/// <summary>Only the fields that are sent change.</summary>
public class UpdateNotificationSettingsRequest
{
    public const string TimePattern = @"^([01]\d|2[0-3]):[0-5]\d$";

    public bool? PushEnabled { get; set; }
    public bool? MorningEnabled { get; set; }

    /// <summary>"HH:mm", before 12:00.</summary>
    [RegularExpression(TimePattern, ErrorMessage = "Use HH:mm, e.g. 07:00.")]
    public string? MorningTime { get; set; }

    public bool? EveningEnabled { get; set; }

    /// <summary>"HH:mm", from 12:00.</summary>
    [RegularExpression(TimePattern, ErrorMessage = "Use HH:mm, e.g. 20:00.")]
    public string? EveningTime { get; set; }
}
