using System.ComponentModel.DataAnnotations;
using TheWay.Api.Models.Domain;

namespace TheWay.Api.Models.Dtos.Appointments;

public static class AppointmentPatterns
{
    public const string Date = @"^\d{4}-\d{2}-\d{2}$";
    public const string Time = @"^([01]\d|2[0-3]):[0-5]\d$";
}

/// <summary>Father opens times: a day (his local date), from–to, cut into slots, repeated weekly.</summary>
public class CreateAvailabilityRequest
{
    [Required, RegularExpression(AppointmentPatterns.Date)] public string LocalDate { get; set; } = "";
    [Required, RegularExpression(AppointmentPatterns.Time)] public string Start { get; set; } = "";
    [Required, RegularExpression(AppointmentPatterns.Time)] public string End { get; set; } = "";
    [Range(15, 240)] public int SlotMinutes { get; set; } = 30;
    public AppointmentMode Mode { get; set; } = AppointmentMode.InPerson;
    [MaxLength(AvailabilitySlot.LocationMaxLength)] public string? Location { get; set; }
    [Range(0, 8)] public int RepeatWeeks { get; set; }
}

public record CreateAvailabilityResponse(int Created, int Skipped);

/// <summary>Father removes several open times at once (e.g. all of one day).</summary>
public class RemoveSlotsRequest
{
    [Required, MaxLength(200)] public List<Guid> Ids { get; set; } = new();
}

public record RemoveSlotsResponse(int Removed, int Skipped);

public class BookRequest
{
    public Guid SlotId { get; set; }
    public AppointmentPurpose Purpose { get; set; } = AppointmentPurpose.Confession;
    [MaxLength(Appointment.NoteMaxLength)] public string? Note { get; set; }
}

/// <summary>Father books for a god child: on a slot, or at a free time (his local date + from–to).</summary>
public class PriestBookRequest
{
    public Guid? SlotId { get; set; }
    [RegularExpression(AppointmentPatterns.Date)] public string? LocalDate { get; set; }
    [RegularExpression(AppointmentPatterns.Time)] public string? Start { get; set; }
    [RegularExpression(AppointmentPatterns.Time)] public string? End { get; set; }
    public AppointmentMode Mode { get; set; } = AppointmentMode.InPerson;
    [MaxLength(AvailabilitySlot.LocationMaxLength)] public string? Location { get; set; }
    public AppointmentPurpose Purpose { get; set; } = AppointmentPurpose.Confession;
    [MaxLength(Appointment.NoteMaxLength)] public string? Note { get; set; }
}

public class CancelAppointmentRequest
{
    [MaxLength(Appointment.NoteMaxLength)] public string? Reason { get; set; }
}

public class OpenSlotResponse
{
    public Guid Id { get; set; }
    public DateTime StartUtc { get; set; }
    public DateTime EndUtc { get; set; }
    public AppointmentMode Mode { get; set; }
    public string? Location { get; set; }
}

public class AppointmentResponse
{
    public Guid Id { get; set; }
    public Guid? SlotId { get; set; }
    public Guid PriestId { get; set; }
    public string PriestName { get; set; } = "";
    public Guid GodChildId { get; set; }
    public string GodChildName { get; set; } = "";
    public DateTime StartUtc { get; set; }
    public DateTime EndUtc { get; set; }
    public AppointmentMode Mode { get; set; }
    public string? Location { get; set; }
    public AppointmentPurpose Purpose { get; set; }
    public string? Note { get; set; }
    public AppointmentStatus Status { get; set; }
    public bool BookedByFather { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public bool CancelledByFather { get; set; }
    public string? CancelReason { get; set; }
}

public class ScheduleSlotResponse : OpenSlotResponse
{
    /// <summary>The booking on this slot, or null if it's still open.</summary>
    public AppointmentResponse? Booking { get; set; }
}

public class ScheduleResponse
{
    public List<ScheduleSlotResponse> Slots { get; set; } = new();
    /// <summary>Every appointment in the range, booked or cancelled, slot or free time.</summary>
    public List<AppointmentResponse> Appointments { get; set; } = new();
}
