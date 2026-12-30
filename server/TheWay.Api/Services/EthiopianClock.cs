namespace TheWay.Api.Services;

/// <summary>
/// Ethiopian time: the clock counts from sunrise and sunset, so 7:00 AM is
/// 1 o'clock in the morning and 8:00 PM is 2 o'clock in the evening. Used for
/// what people read in phone and Telegram messages; times are still stored in
/// UTC. Mirrors client/src/lib/ethiopianClock.ts; keep the two in sync.
/// </summary>
public static class EthiopianClock
{
    /// <summary>The hour as said in Ethiopian time: 7 → 1, 12 → 6, 18 → 12, 20 → 2.</summary>
    public static int Hour(int hour) => (hour + 6) % 12 == 0 ? 12 : (hour + 6) % 12;

    /// <summary>9:00 → "ጠዋት 3 ሰዓት"; 9:30 → "ጠዋት 3:30 ሰዓት".</summary>
    public static string FormatAm(TimeOnly time)
    {
        var part = time.Hour switch { < 6 => "ሌሊት", < 12 => "ጠዋት", < 18 => "ቀን", _ => "ማታ" };
        var minutes = time.Minute == 0 ? "" : $":{time.Minute:00}";
        return $"{part} {Hour(time.Hour)}{minutes} ሰዓት";
    }

    /// <summary>9:30 → "3:30 morning". Say "Ethiopian time" beside it: alone it could be read as 3:30 AM.</summary>
    public static string FormatEn(TimeOnly time)
    {
        var part = time.Hour switch { < 6 => "night", < 12 => "morning", < 18 => "daytime", _ => "evening" };
        return $"{Hour(time.Hour)}:{time.Minute:00} {part}";
    }
}
