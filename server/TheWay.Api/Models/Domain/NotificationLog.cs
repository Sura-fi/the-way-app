namespace TheWay.Api.Models.Domain;

/// <summary>
/// "This person already got this notification." Key names one notification,
/// e.g. "evening:2026-11-22" or "appt:{id}:1h".
///
/// (UserId, Key) is unique, so a job that runs every minute, restarts, or runs
/// twice can try to insert the same key again and the database refuses it:
/// each reminder is sent at most once (an idempotency key).
/// </summary>
public class NotificationLog
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Key { get; set; } = string.Empty;
    public DateTime SentAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
}
