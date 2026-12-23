using System.Text.Json.Serialization;

namespace TheWay.Api.Models.Domain;

// Sent and received as names ("Confession", "Phone"), not numbers.

[JsonConverter(typeof(JsonStringEnumConverter<AppointmentMode>))]
public enum AppointmentMode
{
    InPerson,
    Phone,
    Online,
}

[JsonConverter(typeof(JsonStringEnumConverter<AppointmentPurpose>))]
public enum AppointmentPurpose
{
    Confession,
    Counselling,
    Other,
}

[JsonConverter(typeof(JsonStringEnumConverter<AppointmentStatus>))]
public enum AppointmentStatus
{
    Booked,
    Cancelled,
}

/// <summary>
/// A time Father has opened for meetings, e.g. Saturday 09:00–09:30.
/// Stored in UTC; created from Father's own local time (UserClock.ToUtc), shown
/// in each reader's local time. A removed slot stays (IsCancelled) so its
/// history and a cancelled booking still point at it.
/// </summary>
public class AvailabilitySlot
{
    public const int LocationMaxLength = 200;

    public Guid Id { get; set; }
    public Guid PriestId { get; set; }
    public DateTime StartUtc { get; set; }
    public DateTime EndUtc { get; set; }
    public AppointmentMode Mode { get; set; } = AppointmentMode.InPerson;
    public string? Location { get; set; }
    public bool IsCancelled { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User Priest { get; set; } = null!;
}

/// <summary>
/// A meeting between Father and one god child: booked by the child on an open
/// slot, or by Father (on a slot, or at any free time: SlotId = null).
/// At most one Booked appointment per slot: a partial unique index on SlotId
/// WHERE Status = 'Booked' makes the database refuse a second booking, so two
/// people tapping the same time at the same moment can't both get it.
/// Times are copied from the slot, so a booking keeps its time even if the slot changes.
/// </summary>
public class Appointment
{
    public const int NoteMaxLength = 200;

    public Guid Id { get; set; }
    public Guid? SlotId { get; set; }
    public Guid PriestId { get; set; }
    public Guid GodChildId { get; set; }
    public DateTime StartUtc { get; set; }
    public DateTime EndUtc { get; set; }
    public AppointmentMode Mode { get; set; }
    public string? Location { get; set; }
    public AppointmentPurpose Purpose { get; set; }
    public string? Note { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Booked;

    public Guid CreatedById { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public Guid? CancelledById { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }

    public AvailabilitySlot? Slot { get; set; }
    public User Priest { get; set; } = null!;
    public User GodChild { get; set; } = null!;
}
