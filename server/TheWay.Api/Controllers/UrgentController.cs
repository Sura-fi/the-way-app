using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TheWay.Api.Models.Dtos.Urgent;
using TheWay.Api.Services.Urgent;

namespace TheWay.Api.Controllers;

/// <summary>
/// Urgent messages, for God Children and Father alike. A god child's messages
/// always go to Father; Father picks a god child.
/// </summary>
[ApiController]
[Route("api/urgent")]
[Authorize]
public class UrgentController : ControllerBase
{
    private readonly UrgentService _urgent;

    public UrgentController(UrgentService urgent) => _urgent = urgent;

    // POST /api/urgent  { content, recipientId? }
    // 429 { message, resetsAt } over the limit.
    [HttpPost]
    public async Task<IActionResult> Send([FromBody] SendUrgentRequest request, CancellationToken ct)
    {
        var content = request.Content.Trim();
        if (content.Length == 0) return BadRequest(new { message = "Write a message first." });
        if (IsPriest && request.RecipientId == null) return BadRequest(new { message = "Choose a god child." });

        var result = await _urgent.SendAsync(UserId, IsPriest, content, request.RecipientId, ct);
        return result.Status switch
        {
            UrgentSendStatus.Sent => Ok(result.Message),
            UrgentSendStatus.OverLimit => StatusCode(StatusCodes.Status429TooManyRequests,
                new { message = "You've used all your urgent messages for now.", resetsAt = result.ResetsAt }),
            _ => NotFound(new { message = IsPriest ? "God child not found." : "Father isn't set up yet." }),
        };
    }

    // GET /api/urgent/inbox — messages to me, unread first
    [HttpGet("inbox")]
    public async Task<IActionResult> Inbox(CancellationToken ct) => Ok(await _urgent.InboxAsync(UserId, ct));

    // GET /api/urgent/sent — messages from me, with ReadAt
    [HttpGet("sent")]
    public async Task<IActionResult> Sent(CancellationToken ct) => Ok(await _urgent.SentAsync(UserId, ct));

    // POST /api/urgent/{id}/read
    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken ct) =>
        await _urgent.MarkReadAsync(id, UserId, ct) ? NoContent() : NotFound(new { message = "Message not found." });

    // GET /api/urgent/quota — { used, limit, resetsAt }
    [HttpGet("quota")]
    public async Task<IActionResult> Quota(CancellationToken ct) => Ok(await _urgent.QuotaAsync(UserId, IsPriest, ct));

    // GET /api/urgent/unread-count — { count }, for the badge on the nav
    [HttpGet("unread-count")]
    public async Task<IActionResult> UnreadCount(CancellationToken ct) =>
        Ok(new { count = await _urgent.UnreadCountAsync(UserId, ct) });

    // [Authorize] guarantees the claim
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private bool IsPriest => User.IsInRole("Priest");
}
