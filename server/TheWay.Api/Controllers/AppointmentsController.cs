using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TheWay.Api.Models.Dtos.Appointments;
using TheWay.Api.Services.Appointments;

namespace TheWay.Api.Controllers;

/// <summary>
/// Booking and cancelling. God children book Father's open times; Father books
/// for a god child (on an open time or at any free time). Either side cancels.
/// </summary>
[ApiController]
[Route("api/appointments")]
[Authorize]
public class AppointmentsController : ControllerBase
{
    private static readonly TimeSpan MaxRange = TimeSpan.FromDays(100);
    private readonly AppointmentService _appointments;

    public AppointmentsController(AppointmentService appointments) => _appointments = appointments;

    // GET /api/appointments/open?from=&to=  (UTC) — Father's free times
    [HttpGet("open")]
    [Authorize(Roles = "GodChild")]
    public async Task<IActionResult> Open([FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken ct)
    {
        if (!TryRange(from, to, MaxRange, out var f, out var t))
            return BadRequest(new { message = "Give a from–to range of at most 100 days." });
        return Ok(await _appointments.OpenSlotsAsync(f, t, ct));
    }

    // POST /api/appointments { slotId, purpose, note }
    // 409 taken · 429 already 2 upcoming · 400 already started · 404 no such time
    [HttpPost]
    [Authorize(Roles = "GodChild")]
    public async Task<IActionResult> Book([FromBody] BookRequest request, CancellationToken ct) =>
        ToResult(await _appointments.BookAsync(UserId, request, ct));

    // GET /api/appointments/mine — upcoming and the last 30 days
    [HttpGet("mine")]
    [Authorize(Roles = "GodChild")]
    public async Task<IActionResult> Mine(CancellationToken ct) => Ok(await _appointments.MineAsync(UserId, ct));

    // POST /api/appointments/for/{godChildId} { slotId | localDate+start+end, mode, location, purpose, note }
    [HttpPost("for/{godChildId:guid}")]
    [Authorize(Roles = "Priest")]
    public async Task<IActionResult> BookFor(Guid godChildId, [FromBody] PriestBookRequest request, CancellationToken ct) =>
        ToResult(await _appointments.BookForAsync(UserId, godChildId, request, ct));

    // POST /api/appointments/{id}/cancel { reason }
    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, [FromBody] CancelAppointmentRequest? request, CancellationToken ct) =>
        await _appointments.CancelAsync(UserId, User.IsInRole("Priest"), id, request?.Reason, ct) switch
        {
            CancelStatus.Cancelled => NoContent(),
            CancelStatus.TooLate => Conflict(new { message = "This appointment has already started or was cancelled." }),
            _ => NotFound(new { message = "Appointment not found." }),
        };

    private IActionResult ToResult(BookResult result) => result.Status switch
    {
        BookStatus.Booked => Ok(result.Appointment),
        BookStatus.Taken => Conflict(new { message = "Someone has just booked this time." }),
        BookStatus.TooMany => StatusCode(StatusCodes.Status429TooManyRequests,
            new { message = $"You already have {AppointmentService.MaxUpcomingPerGodChild} upcoming appointments." }),
        BookStatus.Past => BadRequest(new { message = "This time has already started." }),
        BookStatus.Invalid => BadRequest(new { message = "Check the date and times (at most 4 hours)." }),
        BookStatus.Overlap => Conflict(new { message = "You already have an appointment at that time." }),
        _ => NotFound(new { message = "Not found." }),
    };

    /// <summary>A from–to range, both treated as UTC, at most maxRange long.</summary>
    internal static bool TryRange(DateTime from, DateTime to, TimeSpan maxRange, out DateTime f, out DateTime t)
    {
        f = DateTime.SpecifyKind(from.Kind == DateTimeKind.Local ? from.ToUniversalTime() : from, DateTimeKind.Utc);
        t = DateTime.SpecifyKind(to.Kind == DateTimeKind.Local ? to.ToUniversalTime() : to, DateTimeKind.Utc);
        return from != default && to != default && t > f && t - f <= maxRange;
    }

    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
