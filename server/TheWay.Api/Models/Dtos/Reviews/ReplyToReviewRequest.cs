using System.ComponentModel.DataAnnotations;
using TheWay.Api.Validation;

namespace TheWay.Api.Models.Dtos.Reviews;

/// <summary>
/// A God Child's one reply to a priest comment.
/// [ApiController] answers 400 before the controller runs if these checks fail.
/// </summary>
public class ReplyToReviewRequest
{
    public const int MaxWords = 50;
    public const int MaxChars = 500;   // safety cap only; the rule users see is 50 words

    [Required]
    [MaxLength(MaxChars)]
    [MaxWords(MaxWords)]
    public string Content { get; set; } = string.Empty;
}
