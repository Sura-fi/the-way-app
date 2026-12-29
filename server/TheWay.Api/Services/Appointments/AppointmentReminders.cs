using Microsoft.EntityFrameworkCore;
using TheWay.Api.Data;
using TheWay.Api.Models.Domain;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Appointments;

/// <summary>
/// Reminds both people 24 hours and 1 hour before an appointment. Runs every
/// minute in the reminder scheduler, with the same claim-then-send keys as the
/// daily reminders ("appt:{id}:24h" per person), so each goes out once.
///
///  - 24 h: only if it was booked at least 24 h ahead (otherwise the booking
///    message was the reminder), and not once the 1 h one is due.
///  - 1 h: only if it was booked at least 1 h ahead.
/// </summary>
public sealed class AppointmentReminders
{
    private static readonly TimeSpan DayBefore = TimeSpan.FromHours(24);
    private static readonly TimeSpan HourBefore = TimeSpan.FromHours(1);

    private readonly AppDbContext _db;
    private readonly NotificationService _notifications;
    private readonly ILogger<AppointmentReminders> _logger;

    public AppointmentReminders(AppDbContext db, NotificationService notifications, ILogger<AppointmentReminders> logger)
    {
        _db = db;
        _notifications = notifications;
        _logger = logger;
    }

    private sealed record Due(Appointment Appointment, Guid UserId, bool ToFather, bool DayBefore, string OtherName, string Zone)
    {
        public string Key => $"appt:{Appointment.Id}:{(DayBefore ? "24h" : "1h")}";
    }

    public async Task<int> RunAsync(DateTime utcNow, CancellationToken ct = default)
    {
        // Everything starting within the next 24 hours (one query, with both people)
        var soon = await _db.Appointments.AsNoTracking()
            .Where(a => a.Status == AppointmentStatus.Booked && a.StartUtc > utcNow && a.StartUtc <= utcNow + DayBefore)
            .Select(a => new
            {
                Appointment = a,
                ChildName = a.GodChild.FormalName,
                ChildZone = a.GodChild.TimeZone,
                ChildActive = a.GodChild.IsActive,
                PriestZone = a.Priest.TimeZone,
            })
            .ToListAsync(ct);
        if (soon.Count == 0) return 0;

        var due = new List<Due>();
        foreach (var x in soon)
        {
            var a = x.Appointment;
            var left = a.StartUtc - utcNow;
            var bookedAhead = a.StartUtc - a.CreatedAt;
            bool? dayBefore =
                left <= HourBefore ? (bookedAhead >= HourBefore ? false : null)
                : bookedAhead >= DayBefore ? true
                : null;
            if (dayBefore == null) continue;

            due.Add(new Due(a, a.PriestId, true, dayBefore.Value, x.ChildName, x.PriestZone));
            if (x.ChildActive) due.Add(new Due(a, a.GodChildId, false, dayBefore.Value, "", x.ChildZone));
        }
        if (due.Count == 0) return 0;

        // Skip what was already sent (one query), then claim-then-send the rest
        var ids = due.Select(d => d.UserId).Distinct().ToList();
        var keys = due.Select(d => d.Key).Distinct().ToList();
        var sentKeys = (await _db.NotificationLogs.AsNoTracking()
                .Where(l => ids.Contains(l.UserId) && keys.Contains(l.Key))
                .Select(l => new { l.UserId, l.Key })
                .ToListAsync(ct))
            .Select(l => (l.UserId, l.Key))
            .ToHashSet();

        var sent = 0;
        var reached = new ReachCount();
        foreach (var d in due.Where(d => !sentKeys.Contains((d.UserId, d.Key))))
        {
            ct.ThrowIfCancellationRequested();
            if (!await _notifications.TryClaimAsync(d.UserId, d.Key, ct)) continue;
            try
            {
                reached.Add(await _notifications.SendAsync(d.UserId,
                    AppointmentTexts.Reminder(d.Appointment, d.DayBefore, d.ToFather, d.OtherName, d.Zone),
                    Delivery.Everywhere, ct));
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Appointment reminder {Key} failed for user {UserId}.", d.Key, d.UserId);
            }
        }

        if (sent > 0) _logger.LogInformation("Appointment reminders: sent {Count}, reaching {Reached}.", sent, reached);
        return sent;
    }
}
