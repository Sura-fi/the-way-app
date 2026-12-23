using System.ComponentModel.DataAnnotations;
using TheWay.Api.Models.Domain;

namespace TheWay.Api.Models.Dtos.Urgent;

public class SendUrgentRequest
{
    [Required, MaxLength(UrgentMessage.MaxLength)]
    public string Content { get; set; } = string.Empty;

    /// <summary>Father only: which god child. A god child always writes to Father.</summary>
    public Guid? RecipientId { get; set; }
}

public class UrgentMessageResponse
{
    public Guid Id { get; set; }
    public Guid SenderId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public Guid RecipientId { get; set; }
    public string RecipientName { get; set; } = string.Empty;
    /// <summary>True when Father wrote it (the god child's view shows "Father").</summary>
    public bool FromFather { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? ReadAt { get; set; }
}

/// <summary>used of limit in the window; resetsAt = when the next one frees up (null if not at the limit).</summary>
public record UrgentQuotaResponse(int Used, int Limit, DateTime? ResetsAt);
