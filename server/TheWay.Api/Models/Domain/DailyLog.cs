namespace TheWay.Api.Models.Domain;

public class DailyLog
{
    /// <summary>Prayer, Bible reading, spiritual books, good deeds, avoiding evil.</summary>
    public const int ActivityCount = 5;

    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public DateOnly LogDate { get; set; }

    // The 5 spiritual activities — stores selected sub-options
    public List<string> PrayerSelections { get; set; } = new();
    public List<string> BibleReadingSelections { get; set; } = new();
    public List<string> SpiritualBooksSelections { get; set; } = new();
    public List<string> GoodDeedsSelections { get; set; } = new();
    public List<string> AvoidingEvilSelections { get; set; } = new();

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>How many of the 5 activities are ticked (an activity with any selection counts).</summary>
    public int CountDone() =>
        (PrayerSelections.Count > 0 ? 1 : 0) +
        (BibleReadingSelections.Count > 0 ? 1 : 0) +
        (SpiritualBooksSelections.Count > 0 ? 1 : 0) +
        (GoodDeedsSelections.Count > 0 ? 1 : 0) +
        (AvoidingEvilSelections.Count > 0 ? 1 : 0);

    // Navigation property — links back to the User who owns this log
    public User User { get; set; } = null!;
}
