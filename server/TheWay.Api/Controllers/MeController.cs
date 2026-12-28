using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TheWay.Api.Models.Dtos.Reviews;
using TheWay.Api.Services;

namespace TheWay.Api.Controllers;

/// <summary>
/// Self-service endpoints for God Children to access their own history.
/// </summary>
[ApiController]
[Route("api/me")]
[Authorize(Roles = "GodChild")]
public class MeController : ControllerBase
{
    private readonly UserService _userService;
    private readonly ReviewService _reviewService;

    public MeController(UserService userService, ReviewService reviewService)
    {
        _userService = userService;
        _reviewService = reviewService;
    }

    // ──────────────────────────────────────────
    // GET /api/me/weeks
    // GodChild's own weekly history
    // ──────────────────────────────────────────
    [HttpGet("weeks")]
    public async Task<IActionResult> GetMyWeeks()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var weeks = await _userService.GetWeekHistoryAsync(userId.Value);
        return Ok(weeks);
    }

    // ──────────────────────────────────────────
    // GET /api/me/weeks/{weekNumber}
    // GodChild's own week detail
    // ──────────────────────────────────────────
    [HttpGet("weeks/{weekNumber}")]
    public async Task<IActionResult> GetMyWeekLogs(int weekNumber)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var result = await _userService.GetWeekLogsAsync(userId.Value, weekNumber);

        if (result == null)
            return NotFound(new { message = "Week not found." });

        return Ok(result);
    }

    // ──────────────────────────────────────────
    // DELETE /api/me/weeks/{weekNumber}
    // GodChild clears their own week data
    // ──────────────────────────────────────────
    [HttpDelete("weeks/{weekNumber}")]
    public async Task<IActionResult> DeleteMyWeekData(int weekNumber)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var success = await _userService.DeleteWeekDataAsync(userId.Value, weekNumber, includeReviews: false);

        if (!success)
            return NotFound(new { message = "Week not found or cannot be deleted." });

        return Ok(new { message = $"Week {weekNumber} data cleared." });
    }

    // ──────────────────────────────────────────
    // GET /api/me/profile
    // GodChild's own profile with week info
    // ──────────────────────────────────────────
    [HttpGet("profile")]
    public async Task<IActionResult> GetMyProfile()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var detail = await _userService.GetUserByIdAsync(userId.Value);
        if (detail == null) return NotFound();

        return Ok(detail);
    }

    // ──────────────────────────────────────────
    // GET /api/me/priest
    // Public info of this god child's priest (name, phone, picture)
    // ──────────────────────────────────────────
    [HttpGet("priest")]
    public async Task<IActionResult> GetMyPriest()
    {
        var priest = await _userService.GetPriestPublicAsync();
        if (priest == null) return NotFound();

        return Ok(priest);
    }

    // ──────────────────────────────────────────
    // GET /api/me/stats?date=YYYY-MM-DD
    // GodChild's own profile-card stats (server is source of truth).
    // `date` = client's local today (optional) to anchor streak/this-month.
    // ──────────────────────────────────────────
    [HttpGet("stats")]
    public async Task<IActionResult> GetMyStats([FromQuery] DateOnly? date)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var stats = await _userService.GetMyStatsAsync(userId.Value, date);
        return Ok(stats);
    }

    // ──────────────────────────────────────────
    // GET /api/me/logs?from=YYYY-MM-DD&to=YYYY-MM-DD
    // GodChild's own daily logs in a date range (for the progress calendar).
    // ──────────────────────────────────────────
    [HttpGet("logs")]
    public async Task<IActionResult> GetMyLogs(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var logs = await _userService.GetUserLogsAsync(userId.Value, from, to);
        return Ok(logs);
    }

    // ──────────────────────────────────────────
    // GET /api/me/reviews
    // All of this GodChild's non-expired priest comments, newest first
    // (the Father tab)
    // ──────────────────────────────────────────
    [HttpGet("reviews")]
    public async Task<IActionResult> GetMyReviews()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var reviews = await _reviewService.GetReviewsForChildAsync(userId.Value);
        return Ok(reviews);
    }

    // ──────────────────────────────────────────
    // GET /api/me/reviews/pending
    // Priest comments this GodChild hasn't said "Amen" to yet (for the pop-up)
    // ──────────────────────────────────────────
    [HttpGet("reviews/pending")]
    public async Task<IActionResult> GetMyPendingReviews()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var reviews = await _reviewService.GetPendingForChildAsync(userId.Value);
        return Ok(reviews);
    }

    // ──────────────────────────────────────────
    // POST /api/me/reviews/{reviewId}/acknowledge
    // GodChild says "Amen" to one of their own priest comments
    // ──────────────────────────────────────────
    [HttpPost("reviews/{reviewId:guid}/acknowledge")]
    public async Task<IActionResult> AcknowledgeReview(Guid reviewId)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var review = await _reviewService.AcknowledgeReviewAsync(reviewId, userId.Value);
        if (review == null)
            return NotFound(new { message = "Comment not found." });

        return Ok(review);
    }

    // ──────────────────────────────────────────
    // POST /api/me/reviews/{reviewId}/reply
    // GodChild sends ONE short reply (≤ 50 words) to a priest comment.
    //   400 = bad text (checked by [MaxWords] / [MaxLength] before this runs)
    //   404 = not theirs, expired or missing
    //   409 = they already replied
    // ──────────────────────────────────────────
    [HttpPost("reviews/{reviewId:guid}/reply")]
    public async Task<IActionResult> ReplyToReview(Guid reviewId, [FromBody] ReplyToReviewRequest request)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var result = await _reviewService.ReplyAsync(reviewId, userId.Value, request.Content);

        return result.Outcome switch
        {
            ReplyOutcome.Replied => Ok(result.Review),
            ReplyOutcome.AlreadyReplied => Conflict(new { message = "You already replied to this comment." }),
            _ => NotFound(new { message = "Comment not found." }),
        };
    }

    // ──────────────────────────────────────────
    // PRIVATE: Extract user ID from JWT claims
    // ──────────────────────────────────────────
    private Guid? GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (claim == null || !Guid.TryParse(claim, out var userId))
            return null;
        return userId;
    }
}
