using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TheWay.Api.Services;

public sealed record PlanRange(
    [property: JsonPropertyName("b")] string Book,
    [property: JsonPropertyName("f")] int From,
    [property: JsonPropertyName("t")] int To);

public sealed record PlanDay(
    [property: JsonPropertyName("d")] int Day,
    [property: JsonPropertyName("m")] int Month,
    [property: JsonPropertyName("md")] int MonthDay,
    [property: JsonPropertyName("ch")] int Chapters,
    [property: JsonPropertyName("r")] IReadOnlyList<PlanRange> Readings);

public sealed record PlanBook(
    [property: JsonPropertyName("am")] string Am,
    [property: JsonPropertyName("en")] string En);

/// <summary>
/// The yearly Bible reading plan: read once from the embedded JSON and kept in
/// memory (registered as a singleton; it never changes while the app runs).
///
/// The same file ships with the client (client/src/data/biblePlan2019.json);
/// `npm run check:bible` fails if the two copies ever differ.
/// </summary>
public sealed class BiblePlanProvider
{
    private sealed record PlanFile(
        [property: JsonPropertyName("ethYear")] int EthYear,
        [property: JsonPropertyName("books")] Dictionary<string, PlanBook> Books,
        [property: JsonPropertyName("days")] List<PlanDay> Days);

    public int EthYear { get; }
    public int TotalDays => Days.Count;
    public IReadOnlyList<PlanDay> Days { get; }
    public IReadOnlyDictionary<string, PlanBook> Books { get; }

    public BiblePlanProvider()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("biblePlan2019.json")
            ?? throw new InvalidOperationException("Embedded resource biblePlan2019.json is missing.");
        var plan = JsonSerializer.Deserialize<PlanFile>(stream)
            ?? throw new InvalidOperationException("biblePlan2019.json could not be read.");

        EthYear = plan.EthYear;
        Days = plan.Days;
        Books = plan.Books;
    }

    public PlanDay? GetDay(int planDay) =>
        planDay >= 1 && planDay <= Days.Count ? Days[planDay - 1] : null;

    /// <summary>
    /// The plan day for a local calendar date: 1–366 inside the plan year,
    /// 0 before it starts, TotalDays + 1 after it ends.
    /// </summary>
    public int PlanDayFor(DateOnly localDate)
    {
        var ethiopian = EthiopianCalendar.ToEthiopian(localDate);
        if (ethiopian.Year < EthYear) return 0;
        if (ethiopian.Year > EthYear) return TotalDays + 1;
        return EthiopianCalendar.DayOfYear(ethiopian);
    }

    /// <summary>"Exodus 32–35" / "ኦሪት ዘፀአት 32–35" (several books joined with "; " / "፣ ").</summary>
    public string FormatReading(int planDay, string? locale)
    {
        var day = GetDay(planDay);
        if (day == null) return string.Empty;
        var amharic = locale != "en";
        return string.Join(amharic ? "፣ " : "; ", day.Readings.Select(r =>
        {
            var book = Books.TryGetValue(r.Book, out var b) ? (amharic ? b.Am : b.En) : r.Book;
            return r.From == r.To ? $"{book} {r.From}" : $"{book} {r.From}–{r.To}";
        }));
    }
}
