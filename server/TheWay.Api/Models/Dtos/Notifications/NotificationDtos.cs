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
}

public class UpdateNotificationSettingsRequest
{
    public bool? PushEnabled { get; set; }
}
