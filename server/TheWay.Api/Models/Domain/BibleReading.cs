namespace TheWay.Api.Models.Domain;

/// <summary>
/// One day of the yearly Bible plan that a God Child has read.
///
/// The plan itself (366 days of readings) is reference data shipped with the app
/// (Data/Seed/biblePlan2019.json); only WHO read WHICH day is stored here.
/// (UserId, EthYear, PlanDay) is unique, so marking the same day twice can't
/// create a second row: the database makes "mark as read" idempotent.
/// Kept for the whole year (not part of the 90-day daily-log purge).
/// </summary>
public class BibleReading
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public int EthYear { get; set; }              // Ethiopian year of the plan, e.g. 2019
    public int PlanDay { get; set; }              // 1–366
    public DateTime ReadAt { get; set; }          // UTC, when it was marked
    public DateOnly ReadOnLocalDate { get; set; } // the God Child's own date when they marked it (for the streak)

    public User User { get; set; } = null!;
}
