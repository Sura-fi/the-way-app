using System.ComponentModel.DataAnnotations;

namespace TheWay.Api.Models.Dtos.Bible;

/// <summary>
/// A God Child's progress in the yearly plan. Everything here is DERIVED from
/// their BibleReadings each time it's asked for; none of it is stored, so it can
/// never drift out of date.
/// </summary>
public class BibleProgressResponse
{
    public int EthYear { get; set; }
    public int TotalDays { get; set; }          // 366
    public int TodayPlanDay { get; set; }       // 1–366; 0 = plan not started; TotalDays+1 = plan over
    public int StartDay { get; set; }           // first day that counts for them (join date or v2 launch)
    public List<int> ReadDays { get; set; } = new();
    public List<int> MissedDays { get; set; } = new();   // from StartDay to yesterday, not read
    public int Percent { get; set; }            // read ÷ days from StartDay to the end of the plan
    public int Streak { get; set; }             // consecutive days (ending today or yesterday) with a reading marked
    public bool ReadToday { get; set; }         // something was marked today (streak already counts today)
}

public class MarkReadRequest
{
    [Range(1, 366)]
    public int PlanDay { get; set; }

    /// <summary>The phone's own date when it was marked (offline marks sync later). Optional.</summary>
    public DateOnly? LocalDate { get; set; }
}

public class BibleSyncItem
{
    [Range(1, 366)]
    public int PlanDay { get; set; }
    public bool Read { get; set; }              // true = mark, false = unmark (the latest intent wins)
    public DateOnly? LocalDate { get; set; }
}
