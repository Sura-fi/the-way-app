namespace TheWay.Api.Services;

/// <summary>
/// Converts between UTC (how we STORE time) and each user's local time (how they LIVE).
/// "Today", "this evening" and "tomorrow at 9" only make sense in the user's own
/// time zone, so anything day-based (reminders, Bible plan day, appointments) goes
/// through here instead of using DateTime.UtcNow directly.
/// </summary>
public static class UserClock
{
    public const string DefaultTimeZoneId = "Africa/Addis_Ababa";

    // Used only if the server has no time zone database. Ethiopia is UTC+3 all
    // year (no daylight saving), so a fixed offset is exact for the default.
    private static readonly TimeZoneInfo EastAfricaFallback = TimeZoneInfo.CreateCustomTimeZone(
        DefaultTimeZoneId, TimeSpan.FromHours(3), "East Africa Time", "East Africa Time");

    /// <summary>True if the id is a time zone this server knows (IANA ids like "Europe/London").</summary>
    public static bool IsValidTimeZone(string? timeZoneId) =>
        !string.IsNullOrWhiteSpace(timeZoneId) &&
        TimeZoneInfo.TryFindSystemTimeZoneById(timeZoneId, out _);

    /// <summary>The user's time zone, falling back to Addis Ababa if unknown.</summary>
    public static TimeZoneInfo GetTimeZone(string? timeZoneId)
    {
        if (!string.IsNullOrWhiteSpace(timeZoneId) &&
            TimeZoneInfo.TryFindSystemTimeZoneById(timeZoneId, out var timeZone))
        {
            return timeZone;
        }

        return TimeZoneInfo.TryFindSystemTimeZoneById(DefaultTimeZoneId, out var addis)
            ? addis
            : EastAfricaFallback;
    }

    /// <summary>The user's current local date and time. Pass utcNow in tests/jobs for a fixed "now".</summary>
    public static DateTime LocalNow(string? timeZoneId, DateTime? utcNow = null) =>
        TimeZoneInfo.ConvertTimeFromUtc(utcNow ?? DateTime.UtcNow, GetTimeZone(timeZoneId));

    /// <summary>The user's current local calendar date.</summary>
    public static DateOnly LocalToday(string? timeZoneId, DateTime? utcNow = null) =>
        DateOnly.FromDateTime(LocalNow(timeZoneId, utcNow));

    /// <summary>Converts a wall-clock time in the user's zone (e.g. "Saturday 09:00") to UTC for storage.</summary>
    public static DateTime ToUtc(DateTime localDateTime, string? timeZoneId) =>
        TimeZoneInfo.ConvertTimeToUtc(
            DateTime.SpecifyKind(localDateTime, DateTimeKind.Unspecified),
            GetTimeZone(timeZoneId));
}
