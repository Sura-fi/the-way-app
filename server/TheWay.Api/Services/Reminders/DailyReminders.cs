using Microsoft.EntityFrameworkCore;
using TheWay.Api.Data;
using TheWay.Api.Models.Domain;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Reminders;

/// <summary>
/// The morning and evening reminders, worked out for one moment. The scheduler
/// calls RunAsync once a minute with the real time; a test can pass any time.
///
/// Each god child lives in their own time zone, so "20:00" is a different UTC
/// moment for each of them: we load everyone once, work out each person's
/// local time in memory, and only touch the database again for the few who
/// are due right now.
///
///   morning: from MorningTime for 3 hours  → today's Bible reading, skipped if already read
///   evening: from EveningTime to midnight → "3 of 5 done", skipped if all 5 are done
/// </summary>
public sealed class DailyReminders
{
    /// <summary>
    /// The morning reminder only goes out this long after the chosen time, so a
    /// server that was down all morning doesn't say "good morning" at 3 pm.
    /// </summary>
    public static readonly TimeSpan MorningWindow = TimeSpan.FromHours(3);

    private readonly AppDbContext _db;
    private readonly NotificationService _notifications;
    private readonly BiblePlanProvider _plan;
    private readonly ILogger<DailyReminders> _logger;

    public DailyReminders(
        AppDbContext db,
        NotificationService notifications,
        BiblePlanProvider plan,
        ILogger<DailyReminders> logger)
    {
        _db = db;
        _notifications = notifications;
        _plan = plan;
        _logger = logger;
    }

    private enum Kind { Morning, Evening }

    private sealed record Person(Guid Id, string TimeZone, NotificationSettings? Settings);

    private sealed record Due(Guid UserId, DateOnly LocalDate, Kind Kind)
    {
        public string Key => Kind == Kind.Morning
            ? ReminderKeys.Morning(LocalDate)
            : ReminderKeys.Evening(LocalDate);
    }

    /// <summary>Sends whatever is due at utcNow. Returns how many reminders went out.</summary>
    public async Task<int> RunAsync(DateTime utcNow, CancellationToken cancellationToken = default)
    {
        // 1. Every active god child and their choices, in one query. LEFT JOIN:
        //    no settings row yet means the defaults (both reminders on).
        var people = await (
                from u in _db.Users.AsNoTracking()
                where u.IsActive && u.Role == "GodChild"
                join s in _db.NotificationSettings.AsNoTracking() on u.Id equals s.UserId into settings
                from s in settings.DefaultIfEmpty()
                select new Person(u.Id, u.TimeZone, s))
            .ToListAsync(cancellationToken);

        // 2. Who is due right now, each in their own local time (in memory).
        var due = new List<Due>();
        foreach (var person in people)
        {
            var settings = person.Settings ?? new NotificationSettings { UserId = person.Id };
            var localNow = UserClock.LocalNow(person.TimeZone, utcNow);
            var date = DateOnly.FromDateTime(localNow);
            var time = TimeOnly.FromDateTime(localNow);

            if (settings.MorningEnabled &&
                time.IsBetween(settings.MorningTime, settings.MorningTime.Add(MorningWindow)))
                due.Add(new Due(person.Id, date, Kind.Morning));

            if (settings.EveningEnabled && time >= settings.EveningTime)
                due.Add(new Due(person.Id, date, Kind.Evening));
        }
        if (due.Count == 0) return 0;

        // 3. Drop the ones already sent today (one query). Without this, every
        //    minute until midnight would try (and fail) to claim the same keys.
        var ids = due.Select(d => d.UserId).Distinct().ToList();
        var keys = due.Select(d => d.Key).Distinct().ToList();
        var alreadySent = (await _db.NotificationLogs.AsNoTracking()
                .Where(l => ids.Contains(l.UserId) && keys.Contains(l.Key))
                .Select(l => new { l.UserId, l.Key })
                .ToListAsync(cancellationToken))
            .Select(l => (l.UserId, l.Key))
            .ToHashSet();
        due.RemoveAll(d => alreadySent.Contains((d.UserId, d.Key)));
        if (due.Count == 0) return 0;

        // 4. What each of them has already done today (one query).
        var dueIds = due.Select(d => d.UserId).Distinct().ToList();
        var dates = due.Select(d => d.LocalDate).Distinct().ToList();
        var todayLogs = (await _db.DailyLogs.AsNoTracking()
                .Where(l => dueIds.Contains(l.UserId) && dates.Contains(l.LogDate))
                .ToListAsync(cancellationToken))
            .ToDictionary(l => (l.UserId, l.LogDate)); // one log per user per day (unique index)

        // 5. Claim, then send. The claim is the "only once" guarantee: if another
        //    tick or another server already claimed the key, we skip it.
        var sent = 0;
        var reached = new ReachCount();
        foreach (var d in due)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var log = todayLogs.GetValueOrDefault((d.UserId, d.LocalDate));
            Notice notice;
            if (d.Kind == Kind.Evening)
            {
                var done = log?.CountDone() ?? 0;
                // All done: nothing to remind. No claim either, so nothing is stored.
                if (done >= DailyLog.ActivityCount) continue;
                notice = ReminderTexts.Evening(done);
            }
            else
            {
                // Already read today's portion (e.g. before the reminder time): no need.
                if (log?.BibleReadingSelections.Contains(BiblePlanService.DailyPlanSelection) == true) continue;
                var planDay = _plan.PlanDayFor(d.LocalDate);
                notice = ReminderTexts.Morning(_plan.FormatReading(planDay, "am"), _plan.FormatReading(planDay, "en"));
            }

            if (!await _notifications.TryClaimAsync(d.UserId, d.Key, cancellationToken)) continue;

            try
            {
                // Everywhere: the app left open on a computer must not keep the phone silent
                reached.Add(await _notifications.SendAsync(d.UserId, notice, Delivery.Everywhere, cancellationToken));
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                // Claimed but not sent: it stays unsent (at most once beats twice).
                _logger.LogError(ex, "Reminder {Key} failed for user {UserId}.", d.Key, d.UserId);
            }
        }

        if (sent > 0) _logger.LogInformation("Reminders: sent {Count}, reaching {Reached}.", sent, reached);
        return sent;
    }
}
