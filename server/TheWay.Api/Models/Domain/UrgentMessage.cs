namespace TheWay.Api.Models.Domain;

/// <summary>
/// "I need Father now": a short message that reaches the other person on every
/// channel they turned on and stays on their phone until tapped. A god child
/// writes to Father; Father can write to any god child. Limited (see
/// UrgentSettings) so it keeps meaning "urgent". Deleted after 90 days.
/// </summary>
public class UrgentMessage
{
    public const int MaxLength = 500;

    public Guid Id { get; set; }
    public Guid SenderId { get; set; }
    public Guid RecipientId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    /// <summary>When the recipient marked it read; null = not yet.</summary>
    public DateTime? ReadAt { get; set; }

    public User Sender { get; set; } = null!;
    public User Recipient { get; set; } = null!;
}
