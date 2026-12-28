using System.Globalization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TheWay.Api.Data;
using TheWay.Api.Hubs;
using TheWay.Api.Models.Domain;
using TheWay.Api.Models.Dtos.Appointments;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Appointments;

public enum BookStatus
{
    Booked,
    NotFound,     // no such open slot / god child
    Past,         // the time has already started
    Taken,        // someone booked it first (the unique index said no)
    TooMany,      // a god child already has the maximum upcoming
    Invalid,      // free time: end before start, too long
    Overlap,      // free time: Father already has an appointment then
}

public sealed record BookResult(BookStatus Status, AppointmentResponse? Appointment = null);

public enum CancelStatus
{
    Cancelled,
    NotFound,
    TooLate,      // already started or already cancelled
}

/// <summary>
/// Father's open times and the appointments on them.
///
/// Two rules need care when two requests arrive at the same moment:
///  - one booking per slot: the database's partial unique index decides; the
///    loser gets "Taken" (409) instead of a double booking;
///  - at most 2 upcoming per god child: count-then-insert under a per-child
///    advisory lock (the same pattern as urgent messages).
/// </summary>
public sealed class AppointmentService
{
    public const int MaxUpcomingPerGodChild = 2;
    private static readonly TimeSpan MaxFreeTimeLength = TimeSpan.FromHours(4);
    private const int MaxSlotsPerRequest = 300;

    private readonly AppDbContext _db;
    private readonly UserService _users;
    private readonly NotificationService _notifications;
    private readonly IHubContext<QuoteHub> _hub;

    public AppointmentService(AppDbContext db, UserService users, NotificationService notifications, IHubContext<QuoteHub> hub)
    {
        _db = db;
        _users = users;
        _notifications = notifications;
        _hub = hub;
    }

    // ── Father: open times ──────────────────────

    public async Task<CreateAvailabilityResponse?> CreateAvailabilityAsync(
        Guid priestId, CreateAvailabilityRequest req, CancellationToken ct = default)
    {
        var date = DateOnly.ParseExact(req.LocalDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        var start = TimeOnly.ParseExact(req.Start, "HH:mm", CultureInfo.InvariantCulture);
        var end = TimeOnly.ParseExact(req.End, "HH:mm", CultureInfo.InvariantCulture);
        if (end <= start) return null;

        var zone = await ZoneOfAsync(priestId, ct);
        var length = TimeSpan.FromMinutes(req.SlotMinutes);
        var now = DateTime.UtcNow;

        // Every slot in Father's own local time, turned into UTC day by day
        // (so a daylight-saving change between weeks is handled).
        var wanted = new List<(DateTime Start, DateTime End)>();
        for (var week = 0; week <= req.RepeatWeeks; week++)
        {
            var day = date.AddDays(7 * week);
            for (var t = day.ToDateTime(start); t + length <= day.ToDateTime(end); t += length)
                wanted.Add((UserClock.ToUtc(t, zone), UserClock.ToUtc(t + length, zone)));
        }
        if (wanted.Count == 0) return new CreateAvailabilityResponse(0, 0);

        var first = wanted.Min(w => w.Start);
        var last = wanted.Max(w => w.End);
        var existing = await _db.AvailabilitySlots.AsNoTracking()
            .Where(s => s.PriestId == priestId && !s.IsCancelled && s.StartUtc < last && s.EndUtc > first)
            .Select(s => new { s.StartUtc, s.EndUtc })
            .ToListAsync(ct);

        var created = 0;
        foreach (var (s, e) in wanted)
        {
            var overlaps = existing.Any(x => x.StartUtc < e && x.EndUtc > s);
            if (s <= now || overlaps || created >= MaxSlotsPerRequest) continue;
            _db.AvailabilitySlots.Add(new AvailabilitySlot
            {
                Id = Guid.NewGuid(),
                PriestId = priestId,
                StartUtc = s,
                EndUtc = e,
                Mode = req.Mode,
                Location = Clean(req.Location),
            });
            existing.Add(new { StartUtc = s, EndUtc = e });
            created++;
        }
        await _db.SaveChangesAsync(ct);
        if (created > 0) await SlotsChangedAsync(ct);
        return new CreateAvailabilityResponse(created, wanted.Count - created);
    }

    /// <summary>Father removes an open time; a booking on it is cancelled and the god child told.</summary>
    public async Task<bool> RemoveSlotAsync(Guid priestId, Guid slotId, CancellationToken ct = default)
    {
        var slot = await _db.AvailabilitySlots
            .FirstOrDefaultAsync(s => s.Id == slotId && s.PriestId == priestId && !s.IsCancelled, ct);
        if (slot == null) return false;

        slot.IsCancelled = true;
        var booking = await _db.Appointments
            .FirstOrDefaultAsync(a => a.SlotId == slotId && a.Status == AppointmentStatus.Booked, ct);
        if (booking != null) MarkCancelled(booking, priestId, null);
        await _db.SaveChangesAsync(ct);

        if (booking != null && booking.StartUtc > DateTime.UtcNow)
            await TellChildAsync(booking, AppointmentTexts.CancelledByFather, ct);
        await ChangedAsync(booking, ct);
        await SlotsChangedAsync(ct); // god children looking at open times drop it
        return true;
    }

    /// <summary>
    /// Father removes several open times at once ("remove all open times this day").
    /// Only his own, still open, unbooked times: cancelling someone's appointment is
    /// its own step, with a reason. One UPDATE, then one "SlotsChanged".
    /// </summary>
    public async Task<RemoveSlotsResponse> RemoveSlotsAsync(Guid priestId, IReadOnlyCollection<Guid> ids, CancellationToken ct = default)
    {
        var wanted = ids.Distinct().ToList();
        if (wanted.Count == 0) return new RemoveSlotsResponse(0, 0);

        var bookedSlots = _db.Appointments
            .Where(a => a.SlotId != null && a.Status == AppointmentStatus.Booked)
            .Select(a => a.SlotId!.Value);
        var removed = await _db.AvailabilitySlots
            .Where(s => wanted.Contains(s.Id) && s.PriestId == priestId && !s.IsCancelled && !bookedSlots.Contains(s.Id))
            .ExecuteUpdateAsync(u => u.SetProperty(s => s.IsCancelled, true), ct);

        if (removed > 0) await SlotsChangedAsync(ct);
        return new RemoveSlotsResponse(removed, wanted.Count - removed);
    }

    public async Task<ScheduleResponse> ScheduleAsync(Guid priestId, DateTime from, DateTime to, CancellationToken ct = default)
    {
        var appointments = await Responses(_db.Appointments
                .Where(a => a.PriestId == priestId && a.StartUtc >= from && a.StartUtc < to))
            .OrderBy(a => a.StartUtc)
            .ToListAsync(ct);

        var slots = await _db.AvailabilitySlots.AsNoTracking()
            .Where(s => s.PriestId == priestId && !s.IsCancelled && s.StartUtc >= from && s.StartUtc < to)
            .OrderBy(s => s.StartUtc)
            .Select(s => new ScheduleSlotResponse
            {
                Id = s.Id,
                StartUtc = s.StartUtc,
                EndUtc = s.EndUtc,
                Mode = s.Mode,
                Location = s.Location,
            })
            .ToListAsync(ct);

        var bookedBySlot = appointments
            .Where(a => a.SlotId != null && a.Status == AppointmentStatus.Booked)
            .ToDictionary(a => a.SlotId!.Value);
        foreach (var slot in slots) slot.Booking = bookedBySlot.GetValueOrDefault(slot.Id);

        return new ScheduleResponse { Slots = slots, Appointments = appointments };
    }

    // ── God child ───────────────────────────────

    /// <summary>Father's future open times in the range that nobody has booked.</summary>
    public async Task<List<OpenSlotResponse>> OpenSlotsAsync(DateTime from, DateTime to, CancellationToken ct = default)
    {
        var fatherId = await _users.GetFatherIdAsync(ct);
        if (fatherId == null) return new();
        var start = from < DateTime.UtcNow ? DateTime.UtcNow : from;

        return await _db.AvailabilitySlots.AsNoTracking()
            .Where(s => s.PriestId == fatherId && !s.IsCancelled && s.StartUtc > start && s.StartUtc < to &&
                        !_db.Appointments.Any(a => a.SlotId == s.Id && a.Status == AppointmentStatus.Booked))
            .OrderBy(s => s.StartUtc)
            .Select(s => new OpenSlotResponse { Id = s.Id, StartUtc = s.StartUtc, EndUtc = s.EndUtc, Mode = s.Mode, Location = s.Location })
            .ToListAsync(ct);
    }

    public async Task<BookResult> BookAsync(Guid godChildId, BookRequest req, CancellationToken ct = default)
    {
        var fatherId = await _users.GetFatherIdAsync(ct);
        if (fatherId == null) return new BookResult(BookStatus.NotFound);

        Appointment appointment;
        await using (var tx = await _db.Database.BeginTransactionAsync(ct))
        {
            var lockKey = $"appointments:{godChildId}";
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0))", ct);

            var slot = await _db.AvailabilitySlots.AsNoTracking()
                .FirstOrDefaultAsync(s => s.Id == req.SlotId && s.PriestId == fatherId && !s.IsCancelled, ct);
            if (slot == null) return new BookResult(BookStatus.NotFound);
            var now = DateTime.UtcNow;
            if (slot.StartUtc <= now) return new BookResult(BookStatus.Past);

            var upcoming = await _db.Appointments.CountAsync(
                a => a.GodChildId == godChildId && a.Status == AppointmentStatus.Booked && a.StartUtc > now, ct);
            if (upcoming >= MaxUpcomingPerGodChild) return new BookResult(BookStatus.TooMany);

            appointment = FromSlot(slot, godChildId, godChildId, req.Purpose, req.Note);
            if (!await TryInsertAsync(appointment, ct)) return new BookResult(BookStatus.Taken);
            await tx.CommitAsync(ct);
        }

        var childName = await NameOfAsync(godChildId, ct);
        await _notifications.SendAsync(appointment.PriestId,
            AppointmentTexts.BookedByChild(appointment, childName, await ZoneOfAsync(appointment.PriestId, ct)),
            cancellationToken: ct);
        await ChangedAsync(appointment, ct);
        await SlotsChangedAsync(ct);
        return new BookResult(BookStatus.Booked, await ResponseAsync(appointment.Id, ct));
    }

    public async Task<List<AppointmentResponse>> MineAsync(Guid godChildId, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddDays(-30);
        return await Responses(_db.Appointments.Where(a => a.GodChildId == godChildId && a.StartUtc > since))
            .OrderBy(a => a.StartUtc)
            .ToListAsync(ct);
    }

    // ── Father books for a god child ────────────

    public async Task<BookResult> BookForAsync(Guid priestId, Guid godChildId, PriestBookRequest req, CancellationToken ct = default)
    {
        var childExists = await _db.Users.AnyAsync(u => u.Id == godChildId && u.Role == "GodChild" && u.IsActive, ct);
        if (!childExists) return new BookResult(BookStatus.NotFound);
        var now = DateTime.UtcNow;

        Appointment appointment;
        if (req.SlotId is { } slotId)
        {
            var slot = await _db.AvailabilitySlots.AsNoTracking()
                .FirstOrDefaultAsync(s => s.Id == slotId && s.PriestId == priestId && !s.IsCancelled, ct);
            if (slot == null) return new BookResult(BookStatus.NotFound);
            if (slot.StartUtc <= now) return new BookResult(BookStatus.Past);
            appointment = FromSlot(slot, godChildId, priestId, req.Purpose, req.Note);
        }
        else
        {
            if (req.LocalDate == null || req.Start == null || req.End == null) return new BookResult(BookStatus.Invalid);
            var zone = await ZoneOfAsync(priestId, ct);
            var date = DateOnly.ParseExact(req.LocalDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            var start = UserClock.ToUtc(date.ToDateTime(TimeOnly.ParseExact(req.Start, "HH:mm", CultureInfo.InvariantCulture)), zone);
            var end = UserClock.ToUtc(date.ToDateTime(TimeOnly.ParseExact(req.End, "HH:mm", CultureInfo.InvariantCulture)), zone);
            if (end <= start || end - start > MaxFreeTimeLength) return new BookResult(BookStatus.Invalid);
            if (start <= now) return new BookResult(BookStatus.Past);
            var busy = await _db.Appointments.AnyAsync(a =>
                a.PriestId == priestId && a.Status == AppointmentStatus.Booked && a.StartUtc < end && a.EndUtc > start, ct);
            if (busy) return new BookResult(BookStatus.Overlap);
            appointment = new Appointment
            {
                Id = Guid.NewGuid(),
                PriestId = priestId,
                GodChildId = godChildId,
                StartUtc = start,
                EndUtc = end,
                Mode = req.Mode,
                Location = Clean(req.Location),
                Purpose = req.Purpose,
                Note = Clean(req.Note),
                CreatedById = priestId,
            };
        }

        if (!await TryInsertAsync(appointment, ct)) return new BookResult(BookStatus.Taken);

        await TellChildAsync(appointment, AppointmentTexts.BookedByFather, ct);
        await ChangedAsync(appointment, ct);
        if (appointment.SlotId != null) await SlotsChangedAsync(ct);
        return new BookResult(BookStatus.Booked, await ResponseAsync(appointment.Id, ct));
    }

    // ── Either side cancels ─────────────────────

    public async Task<CancelStatus> CancelAsync(Guid userId, bool isPriest, Guid id, string? reason, CancellationToken ct = default)
    {
        var a = await _db.Appointments.FirstOrDefaultAsync(x => x.Id == id &&
            (isPriest ? x.PriestId == userId : x.GodChildId == userId), ct);
        if (a == null) return CancelStatus.NotFound;
        if (a.Status != AppointmentStatus.Booked || a.StartUtc <= DateTime.UtcNow) return CancelStatus.TooLate;

        MarkCancelled(a, userId, Clean(reason));
        await _db.SaveChangesAsync(ct);

        if (isPriest)
        {
            await TellChildAsync(a, AppointmentTexts.CancelledByFather, ct);
        }
        else
        {
            var childName = await NameOfAsync(a.GodChildId, ct);
            await _notifications.SendAsync(a.PriestId,
                AppointmentTexts.CancelledByChild(a, childName, await ZoneOfAsync(a.PriestId, ct)), cancellationToken: ct);
        }
        await ChangedAsync(a, ct);
        if (a.SlotId != null) await SlotsChangedAsync(ct);
        return CancelStatus.Cancelled;
    }

    // ── Helpers ─────────────────────────────────

    private static Appointment FromSlot(AvailabilitySlot slot, Guid godChildId, Guid createdBy, AppointmentPurpose purpose, string? note) => new()
    {
        Id = Guid.NewGuid(),
        SlotId = slot.Id,
        PriestId = slot.PriestId,
        GodChildId = godChildId,
        StartUtc = slot.StartUtc,
        EndUtc = slot.EndUtc,
        Mode = slot.Mode,
        Location = slot.Location,
        Purpose = purpose,
        Note = Clean(note),
        CreatedById = createdBy,
    };

    /// <summary>False when the slot's partial unique index refuses it: someone else got it first.</summary>
    private async Task<bool> TryInsertAsync(Appointment appointment, CancellationToken ct)
    {
        _db.Appointments.Add(appointment);
        try
        {
            await _db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            _db.Entry(appointment).State = EntityState.Detached;
            return false;
        }
    }

    private static void MarkCancelled(Appointment a, Guid byUserId, string? reason)
    {
        a.Status = AppointmentStatus.Cancelled;
        a.CancelledById = byUserId;
        a.CancelledAt = DateTime.UtcNow;
        a.CancelReason = reason;
    }

    private async Task TellChildAsync(Appointment a, Func<Appointment, string?, Notice> text, CancellationToken ct) =>
        await _notifications.SendAsync(a.GodChildId, text(a, await ZoneOfAsync(a.GodChildId, ct)), cancellationToken: ct);

    /// <summary>Both people's open screens reload this appointment.</summary>
    private Task ChangedAsync(Appointment? a, CancellationToken ct) => a == null
        ? Task.CompletedTask
        : _hub.Clients.Users([a.PriestId.ToString(), a.GodChildId.ToString()])
            .SendAsync("AppointmentChanged", new { id = a.Id }, ct);

    /// <summary>God children looking at open times reload them.</summary>
    private Task SlotsChangedAsync(CancellationToken ct) =>
        _hub.Clients.Group(QuoteHub.GodChildrenGroup).SendAsync("SlotsChanged", ct);

    private async Task<string?> ZoneOfAsync(Guid userId, CancellationToken ct) =>
        await _db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.TimeZone).FirstOrDefaultAsync(ct);

    private async Task<string> NameOfAsync(Guid userId, CancellationToken ct) =>
        await _db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.FormalName).FirstOrDefaultAsync(ct) ?? "";

    private async Task<AppointmentResponse?> ResponseAsync(Guid id, CancellationToken ct) =>
        await Responses(_db.Appointments.Where(a => a.Id == id)).FirstOrDefaultAsync(ct);

    private static IQueryable<AppointmentResponse> Responses(IQueryable<Appointment> query) =>
        query.AsNoTracking().Select(a => new AppointmentResponse
        {
            Id = a.Id,
            SlotId = a.SlotId,
            PriestId = a.PriestId,
            PriestName = a.Priest.SpiritualName,
            GodChildId = a.GodChildId,
            GodChildName = a.GodChild.FormalName,
            StartUtc = a.StartUtc,
            EndUtc = a.EndUtc,
            Mode = a.Mode,
            Location = a.Location,
            Purpose = a.Purpose,
            Note = a.Note,
            Status = a.Status,
            BookedByFather = a.CreatedById == a.PriestId,
            CreatedAt = a.CreatedAt,
            CancelledAt = a.CancelledAt,
            CancelledByFather = a.CancelledById == a.PriestId,
            CancelReason = a.CancelReason,
        });

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
