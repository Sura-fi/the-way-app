using Microsoft.EntityFrameworkCore;
using Npgsql;
using TheWay.Api.Data;
using TheWay.Api.Models.Domain;
using TheWay.Api.Models.Dtos.Bible;

namespace TheWay.Api.Services;

/// <summary>
/// The yearly Bible reading plan for God Children: who read which day, and the
/// progress derived from it (percent, missed days, streak).
/// </summary>
public class BiblePlanService
{
    /// <summary>The checklist option ticked under Bible Reading when a plan reading is marked.</summary>
    public const string DailyPlanSelection = "DailyPlan";

    private readonly AppDbContext _db;
    private readonly BiblePlanProvider _plan;
    private readonly DateOnly? _countFrom;

    public BiblePlanService(AppDbContext db, BiblePlanProvider plan, IConfiguration config)
    {
        _db = db;
        _plan = plan;
        // BiblePlan:CountFrom = the v2 launch date. Missed days are counted from the
        // later of this and the user's join date, so people who joined before v2
        // don't start with weeks of "missed" readings.
        _countFrom = DateOnly.TryParse(config["BiblePlan:CountFrom"], out var date) ? date : null;
    }

    // ──────────────────────────────────────────
    // PROGRESS — derived from the readings every time
    // ──────────────────────────────────────────
    public async Task<BibleProgressResponse?> GetProgressAsync(Guid userId)
    {
        var user = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.CreatedAt, u.TimeZone })
            .FirstOrDefaultAsync();
        if (user == null) return null;

        var readings = await _db.BibleReadings.AsNoTracking()
            .Where(r => r.UserId == userId && r.EthYear == _plan.EthYear)
            .Select(r => new { r.PlanDay, r.ReadOnLocalDate })
            .ToListAsync();

        var localToday = UserClock.LocalToday(user.TimeZone);
        var todayPlanDay = _plan.PlanDayFor(localToday);
        var startDay = StartDayFor(user.CreatedAt, user.TimeZone);

        var readDays = readings.Select(r => r.PlanDay).Distinct().OrderBy(d => d).ToList();
        var readSet = readDays.ToHashSet();

        // Missed = every day from StartDay up to yesterday that isn't read
        var lastPastDay = Math.Min(todayPlanDay - 1, _plan.TotalDays);
        var missed = new List<int>();
        for (var day = Math.Max(startDay, 1); day <= lastPastDay; day++)
            if (!readSet.Contains(day)) missed.Add(day);

        // Percent of the days that count for them (StartDay … end of plan)
        var countable = _plan.TotalDays - startDay + 1;
        var readCountable = readDays.Count(d => d >= startDay);
        var percent = PercentOf(readCountable, countable);

        // Streak: consecutive local days with at least one reading marked,
        // ending today (or yesterday, so an unfinished today doesn't break it)
        var markedDates = readings.Select(r => r.ReadOnLocalDate).ToHashSet();
        var readToday = markedDates.Contains(localToday);
        var cursor = readToday ? localToday : localToday.AddDays(-1);
        var streak = 0;
        while (markedDates.Contains(cursor))
        {
            streak++;
            cursor = cursor.AddDays(-1);
        }

        return new BibleProgressResponse
        {
            EthYear = _plan.EthYear,
            TotalDays = _plan.TotalDays,
            TodayPlanDay = todayPlanDay,
            StartDay = startDay,
            ReadDays = readDays,
            MissedDays = missed,
            Percent = percent,
            Streak = streak,
            ReadToday = readToday,
        };
    }

    // ──────────────────────────────────────────
    // PERCENT for many users at once (priest's list): ONE query, not one per child
    // ──────────────────────────────────────────
    public async Task<Dictionary<Guid, int>> GetPercentsAsync(
        IEnumerable<(Guid Id, DateTime CreatedAt, string? TimeZone)> users)
    {
        var list = users.ToList();
        var ids = list.Select(u => u.Id).ToList();

        var readsByUser = (await _db.BibleReadings.AsNoTracking()
                .Where(r => ids.Contains(r.UserId) && r.EthYear == _plan.EthYear)
                .Select(r => new { r.UserId, r.PlanDay })
                .ToListAsync())
            .GroupBy(r => r.UserId)
            .ToDictionary(g => g.Key, g => g.Select(r => r.PlanDay).ToList());

        return list.ToDictionary(u => u.Id, u =>
        {
            var startDay = StartDayFor(u.CreatedAt, u.TimeZone);
            var countable = _plan.TotalDays - startDay + 1;
            if (countable <= 0 || !readsByUser.TryGetValue(u.Id, out var days)) return 0;
            return PercentOf(days.Count(d => d >= startDay), countable);
        });
    }

    // ──────────────────────────────────────────
    // MARK READ — idempotent: marking a day twice changes nothing
    // ──────────────────────────────────────────
    public async Task<MarkResult> MarkReadAsync(Guid userId, int planDay, DateOnly? localDate)
    {
        var user = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.TimeZone })
            .FirstOrDefaultAsync();
        if (user == null) return MarkResult.NotFound;

        var localToday = UserClock.LocalToday(user.TimeZone);
        if (planDay < 1 || planDay > _plan.TotalDays || planDay > _plan.PlanDayFor(localToday))
            return MarkResult.FutureDay; // can't read ahead of the plan

        // The phone's date for an offline mark; never in the future
        var markedOn = localDate is { } d && d <= localToday ? d : localToday;

        _db.BibleReadings.Add(new BibleReading
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            EthYear = _plan.EthYear,
            PlanDay = planDay,
            ReadAt = DateTime.UtcNow,
            ReadOnLocalDate = markedOn,
        });

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // Already read: the unique index (UserId, EthYear, PlanDay) said no.
            // That's the idempotency guarantee: same request, same result.
            _db.ChangeTracker.Clear();
            return MarkResult.Ok;
        }

        await AddDailyPlanToLogAsync(userId, markedOn);
        return MarkResult.Ok;
    }

    // ──────────────────────────────────────────
    // UNMARK — also idempotent
    // ──────────────────────────────────────────
    public async Task UnmarkAsync(Guid userId, int planDay)
    {
        var reading = await _db.BibleReadings
            .FirstOrDefaultAsync(r => r.UserId == userId && r.EthYear == _plan.EthYear && r.PlanDay == planDay);
        if (reading == null) return;

        _db.BibleReadings.Remove(reading);
        await _db.SaveChangesAsync();

        // Untick "Today's plan reading" on that day's checklist, unless another
        // reading was marked on the same day
        var otherSameDay = await _db.BibleReadings.AnyAsync(r =>
            r.UserId == userId && r.ReadOnLocalDate == reading.ReadOnLocalDate);
        if (!otherSameDay)
            await RemoveDailyPlanFromLogAsync(userId, reading.ReadOnLocalDate);
    }

    // ──────────────────────────────────────────
    // SYNC — offline marks/unmarks, applied in order
    // ──────────────────────────────────────────
    public async Task SyncAsync(Guid userId, IEnumerable<BibleSyncItem> items)
    {
        foreach (var item in items)
        {
            if (item.Read) await MarkReadAsync(userId, item.PlanDay, item.LocalDate);
            else await UnmarkAsync(userId, item.PlanDay);
        }
    }

    // ──────────────────────────────────────────
    // PRIVATE
    // ──────────────────────────────────────────

    // Whole percent; any progress shows as at least 1% so a first reading never looks like nothing
    private static int PercentOf(int read, int countable) =>
        countable <= 0 || read <= 0 ? 0 : Math.Clamp((int)Math.Round(100.0 * read / countable), 1, 100);

    // First plan day that counts: the later of the local join date and BiblePlan:CountFrom
    private int StartDayFor(DateTime createdAtUtc, string? timeZone)
    {
        var joined = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(createdAtUtc, DateTimeKind.Utc), UserClock.GetTimeZone(timeZone)));
        var from = _countFrom is { } c && c > joined ? c : joined;
        return Math.Max(1, _plan.PlanDayFor(from));
    }

    // Marking a reading also ticks Bible Reading ▸ "Today's plan reading" for that
    // day. Merged into the existing selections, never replacing them.
    private async Task AddDailyPlanToLogAsync(Guid userId, DateOnly date)
    {
        var log = await _db.DailyLogs.FirstOrDefaultAsync(l => l.UserId == userId && l.LogDate == date);
        if (log == null)
        {
            _db.DailyLogs.Add(new DailyLog
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                LogDate = date,
                BibleReadingSelections = new List<string> { DailyPlanSelection },
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });
        }
        else if (!log.BibleReadingSelections.Contains(DailyPlanSelection))
        {
            // A new list instance so EF sees the change to the array column
            log.BibleReadingSelections = new List<string>(log.BibleReadingSelections) { DailyPlanSelection };
            log.UpdatedAt = DateTime.UtcNow;
        }
        else return;

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // The checklist created today's log at the same moment; the reading is
            // saved, and the next checklist save will carry the tick.
            _db.ChangeTracker.Clear();
        }
    }

    private async Task RemoveDailyPlanFromLogAsync(Guid userId, DateOnly date)
    {
        var log = await _db.DailyLogs.FirstOrDefaultAsync(l => l.UserId == userId && l.LogDate == date);
        if (log == null || !log.BibleReadingSelections.Contains(DailyPlanSelection)) return;
        log.BibleReadingSelections = log.BibleReadingSelections.Where(s => s != DailyPlanSelection).ToList();
        log.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }
}

public enum MarkResult { Ok, NotFound, FutureDay }
