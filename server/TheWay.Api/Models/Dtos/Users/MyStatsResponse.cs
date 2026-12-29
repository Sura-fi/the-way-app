namespace TheWay.Api.Models.Dtos.Users;

// God child's own profile-card stats, computed server-side from PostgreSQL
// (the source of truth) so they survive the offline-cache clear on login.
public class MyStatsResponse
{
    // Of the last 90 days (today included), those with at least one logged activity.
    // Shown as "Last 90 days"; older logs are deleted, so there is no all-time total.
    public int TotalDays { get; set; }

    // Days-with-activity that fall in the current calendar month (per client's local date).
    public int ThisMonthDays { get; set; }

    // Consecutive days (ending today/yesterday) with at least one activity.
    public int CurrentStreak { get; set; }

    // Consecutive days ending exactly yesterday (0 if yesterday was missed).
    // The Today screen shows this + 1 once anything is ticked, so it updates
    // the moment the first activity is ticked, even offline.
    public int StreakBeforeToday { get; set; }
}
