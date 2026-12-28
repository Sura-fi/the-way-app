using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TheWay.Api.Models.Dtos.Bible;
using TheWay.Api.Services;

namespace TheWay.Api.Controllers;

/// <summary>
/// The yearly Bible reading plan, for God Children.
/// Every write answers with the fresh progress, so the app can redraw from one response.
/// </summary>
[ApiController]
[Route("api/bible")]
[Authorize(Roles = "GodChild")]
public class BibleController : ControllerBase
{
    private readonly BiblePlanService _bible;

    public BibleController(BiblePlanService bible)
    {
        _bible = bible;
    }

    // GET /api/bible/progress
    [HttpGet("progress")]
    public async Task<IActionResult> GetProgress()
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var progress = await _bible.GetProgressAsync(userId.Value);
        return progress == null ? NotFound() : Ok(progress);
    }

    // POST /api/bible/read  { planDay, localDate? }
    // Idempotent: marking an already-read day returns 200 with the same progress.
    [HttpPost("read")]
    public async Task<IActionResult> MarkRead([FromBody] MarkReadRequest request)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var result = await _bible.MarkReadAsync(userId.Value, request.PlanDay, request.LocalDate);
        return result switch
        {
            MarkResult.FutureDay => BadRequest(new { message = "That day's reading hasn't come yet." }),
            MarkResult.NotFound => NotFound(),
            _ => Ok(await _bible.GetProgressAsync(userId.Value)),
        };
    }

    // DELETE /api/bible/read/{planDay}
    [HttpDelete("read/{planDay:int}")]
    public async Task<IActionResult> Unmark(int planDay)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        await _bible.UnmarkAsync(userId.Value, planDay);
        return Ok(await _bible.GetProgressAsync(userId.Value));
    }

    // POST /api/bible/read/sync  [ { planDay, read, localDate? }, … ]
    // Marks and unmarks made offline, in the order they happened.
    [HttpPost("read/sync")]
    public async Task<IActionResult> Sync([FromBody] List<BibleSyncItem> items)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();
        if (items.Count > 400) return BadRequest(new { message = "Too many items." });

        await _bible.SyncAsync(userId.Value, items);
        return Ok(await _bible.GetProgressAsync(userId.Value));
    }

    private Guid? GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(claim, out var id) ? id : null;
    }
}
