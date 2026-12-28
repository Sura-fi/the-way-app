namespace TheWay.Api.Services;

/// <summary>A date as plain numbers. Gregorian month 1–12, Ethiopian month 1–13.</summary>
public readonly record struct EthiopianDate(int Year, int Month, int Day);

/// <summary>
/// Ethiopian ⇄ Gregorian conversion through the Julian Day Number (JDN), one
/// continuous count of days that both calendars map to. Mirrors
/// client/src/lib/ethiopianCalendar.ts exactly; keep the two in sync.
/// The Ethiopian year has 12 months of 30 days plus Pagume (5 days, 6 when
/// year % 4 == 3). Meskerem 1 falls on 11 Sep (12 Sep after a leap year).
/// </summary>
public static class EthiopianCalendar
{
    // JDN of the day before the Ethiopian era begins (Amete Mihret epoch, minus 365).
    private const int EthiopianEpochOffset = 1723856;

    public static readonly string[] MonthNamesAm =
        { "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን" };

    public static readonly string[] MonthNamesEn =
        { "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit", "Megabit", "Miyazya", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume" };

    public static bool IsLeapYear(int ethiopianYear) => ethiopianYear % 4 == 3;

    public static int DaysInMonth(int year, int month) =>
        month < 13 ? 30 : (IsLeapYear(year) ? 6 : 5);

    public static bool IsValid(EthiopianDate date) =>
        date.Month is >= 1 and <= 13 && date.Day >= 1 && date.Day <= DaysInMonth(date.Year, date.Month);

    // ── Julian Day Number ───────────────────────
    public static int GregorianToJdn(DateOnly date)
    {
        int a = (14 - date.Month) / 12;
        int y = date.Year + 4800 - a;
        int m = date.Month + 12 * a - 3;
        return date.Day + (153 * m + 2) / 5 + 365 * y + y / 4 - y / 100 + y / 400 - 32045;
    }

    public static DateOnly JdnToGregorian(int jdn)
    {
        int a = jdn + 32044;
        int b = (4 * a + 3) / 146097;
        int c = a - 146097 * b / 4;
        int d = (4 * c + 3) / 1461;
        int e = c - 1461 * d / 4;
        int m = (5 * e + 2) / 153;
        int day = e - (153 * m + 2) / 5 + 1;
        int month = m + 3 - 12 * (m / 10);
        int year = 100 * b + d - 4800 + m / 10;
        return new DateOnly(year, month, day);
    }

    public static int EthiopianToJdn(EthiopianDate date) =>
        EthiopianEpochOffset + 365 + 365 * (date.Year - 1) + date.Year / 4 + 30 * date.Month + date.Day - 31;

    public static EthiopianDate JdnToEthiopian(int jdn)
    {
        int daysSinceEpoch = jdn - EthiopianEpochOffset;          // positive for all modern dates
        int r = daysSinceEpoch % 1461;                            // position inside the 4-year cycle
        int n = r % 365 + 365 * (r / 1460);
        int year = 4 * (daysSinceEpoch / 1461) + r / 365 - r / 1460;
        return new EthiopianDate(year, n / 30 + 1, n % 30 + 1);
    }

    // ── Friendly helpers ────────────────────────
    public static EthiopianDate ToEthiopian(DateOnly gregorian) => JdnToEthiopian(GregorianToJdn(gregorian));

    /// <summary>Throws on impossible dates such as Pagume 6 in a non-leap year.</summary>
    public static DateOnly ToGregorian(EthiopianDate ethiopian)
    {
        if (!IsValid(ethiopian))
            throw new ArgumentOutOfRangeException(nameof(ethiopian), $"Invalid Ethiopian date {ethiopian}.");
        return JdnToGregorian(EthiopianToJdn(ethiopian));
    }

    /// <summary>Meskerem 1 = 1 … Pagume 6 = 366. Used by the Bible reading plan.</summary>
    public static int DayOfYear(EthiopianDate date) => (date.Month - 1) * 30 + date.Day;

    /// <summary>"ኅዳር 1, 2019" or "Hidar 1, 2019".</summary>
    public static string Format(EthiopianDate date, string locale, bool withYear = true)
    {
        var name = (locale == "en" ? MonthNamesEn : MonthNamesAm)[date.Month - 1];
        return withYear ? $"{name} {date.Day}, {date.Year}" : $"{name} {date.Day}";
    }
}
