namespace TheWay.Api.Models.Domain;

/// <summary>
/// One browser or installed app that agreed to receive phone notifications (Web Push).
///
/// When a person taps "turn on", their browser asks its push service (Google,
/// Apple, Mozilla…) for an address. The Endpoint is that address; P256dh and Auth
/// are the browser's keys, used to encrypt each message so only that browser can
/// read it. The same person can have several (phone and laptop).
/// Endpoint is unique: an address belongs to one browser, so if someone else signs
/// in on that phone, the row moves to them.
/// </summary>
public class PushSubscription
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastSuccessAt { get; set; } // last time the push service accepted a message

    public User User { get; set; } = null!;
}
