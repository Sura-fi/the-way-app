using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TheWay.Api.Models.Dtos.Appointments;
using TheWay.Api.Services.Appointments;

namespace TheWay.Api.Controllers;

/// <summary>Father's open times and his calendar.</summary>
[ApiController]
[Route("api/schedule")]
[Authorize(Roles = "Priest")]
public class ScheduleController : ControllerBase
{
    private static readonly TimeSpan MaxRange = TimeSpan.FromDays(100);
    private readonly AppointmentService _appointments;

    public ScheduleController(AppointmentService appointments) => _appointments = appointments;

    // POST /api/schedule/availability → { created, skipped }
    // Past times and times overlapping an existing open time are skipped.
    [HttpPost("availability")]
    public async Task<IActionResult> AddAvailability([FromBody] CreateAvailabilityRequest request, CancellationToken ct)
    {
        var result = await _appointments.CreateAvailabilityAsync(UserId, request, ct);
        return result == null ? BadRequest(new { message = "The end must be after the start." }) : Ok(result);
    }

    // GET /api/schedule?from=&to=  (UTC) → { slots, appointments }
    [HttpGet]
    public async Task<IActionResult> Get([FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken ct)
    {
        if (!AppointmentsController.TryRange(from, to, MaxRange, out var f, out var t))
            return BadRequest(new { message = "Give a from–to range of at most 100 days." });
        return Ok(await _appointments.ScheduleAsync(UserId, f, t, ct));
    }

    // DELETE /api/schedule/slots/{id} — removes an open time (and cancels its booking)
    [HttpDelete("slots/{id:guid}")]
    public async Task<IActionResult> RemoveSlot(Guid id, CancellationToken ct) =>
        await _appointments.RemoveSlotAsync(UserId, id, ct) ? NoContent() : NotFound(new { message = "Time not found." });

    // POST /api/schedule/slots/remove { ids } → { removed, skipped }
    // Several open times at once (a whole day). Booked times are skipped: those are cancelled one by one, with a reason.
    [HttpPost("slots/remove")]
    public async Task<IActionResult> RemoveSlots([FromBody] RemoveSlotsRequest request, CancellationToken ct) =>
        Ok(await _appointments.RemoveSlotsAsync(UserId, request.Ids, ct));

    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
