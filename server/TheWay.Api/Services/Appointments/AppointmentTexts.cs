using System.Globalization;
using TheWay.Api.Models.Domain;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Appointments;

/// <summary>
/// What appointment notifications say. Times are written in the READER's time
/// zone; the Amharic text uses the Ethiopian date. Day names and AM/PM are
/// spelled out here so they don't depend on the server's culture data.
/// </summary>
public static class AppointmentTexts
{
    private static readonly string[] DaysAm = ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"];

    /// <summary>"Sat, Dec 27 · 9:00 AM" / "ቅዳሜ፣ ታኅሣሥ 18 · 9:00 ጥዋት".</summary>
    public static LocalizedText When(DateTime startUtc, string? timeZone)
    {
        var local = UserClock.LocalNow(timeZone, startUtc);
        var eth = EthiopianCalendar.ToEthiopian(DateOnly.FromDateTime(local));
        var hour12 = local.Hour % 12 == 0 ? 12 : local.Hour % 12;
        var am = $"{DaysAm[(int)local.DayOfWeek]}፣ {EthiopianCalendar.MonthNamesAm[eth.Month - 1]} {eth.Day} · " +
                 $"{hour12}:{local.Minute:00} {(local.Hour < 12 ? "ጥዋት" : "ከሰዓት")}";
        var en = local.ToString("ddd, MMM d · h:mm tt", CultureInfo.InvariantCulture);
        return new LocalizedText(am, en);
    }

    public static LocalizedText Mode(AppointmentMode mode) => mode switch
    {
        AppointmentMode.Phone => new("በስልክ", "Phone call"),
        AppointmentMode.Online => new("በኢንተርኔት", "Online"),
        _ => new("በአካል", "In person"),
    };

    public static LocalizedText Purpose(AppointmentPurpose purpose) => purpose switch
    {
        AppointmentPurpose.Confession => new("ንስሐ", "Confession"),
        AppointmentPurpose.Counselling => new("ምክር", "Counselling"),
        _ => new("ሌላ", "Other"),
    };

    private static LocalizedText Join(params LocalizedText?[] parts)
    {
        var p = parts.Where(x => x != null && x.En.Length > 0).ToList();
        return new LocalizedText(string.Join(" · ", p.Select(x => x!.Am)), string.Join(" · ", p.Select(x => x!.En)));
    }

    private static LocalizedText? Plain(string? text) => string.IsNullOrWhiteSpace(text) ? null : new(text, text);

    private static LocalizedText Where(Appointment a) =>
        Join(Mode(a.Mode), Plain(a.Location));

    // ── To Father ───────────────────────────────
    public static Notice BookedByChild(Appointment a, string childName, string? priestZone) => new(
        Kind: "appointment",
        Title: new($"አዲስ ቀጠሮ፦ {childName}", $"New appointment: {childName}"),
        Body: Join(When(a.StartUtc, priestZone), Purpose(a.Purpose), Plain(a.Note)),
        Url: $"/schedule?appt={a.Id}",
        Tag: $"appt-{a.Id}");

    public static Notice CancelledByChild(Appointment a, string childName, string? priestZone) => new(
        Kind: "appointment",
        Title: new($"ቀጠሮ ተሰርዟል፦ {childName}", $"Appointment cancelled: {childName}"),
        Body: Join(When(a.StartUtc, priestZone), Plain(a.CancelReason)),
        Url: $"/schedule?appt={a.Id}",
        Tag: $"appt-{a.Id}");

    // ── To the god child ────────────────────────
    public static Notice BookedByFather(Appointment a, string? childZone) => new(
        Kind: "appointment",
        Title: new("አባ ቀጠሮ ያዙልዎት", "Father booked a time with you"),
        Body: Join(When(a.StartUtc, childZone), Where(a)),
        Url: $"/father?appt={a.Id}",
        Tag: $"appt-{a.Id}");

    public static Notice CancelledByFather(Appointment a, string? childZone) => new(
        Kind: "appointment",
        Title: new("አባ ቀጠሮዎን ሰርዘዋል", "Father cancelled your appointment"),
        Body: Join(When(a.StartUtc, childZone), Plain(a.CancelReason)),
        Url: $"/father?appt={a.Id}",
        Tag: $"appt-{a.Id}");

    // ── Reminders, both sides ───────────────────
    public static Notice Reminder(Appointment a, bool dayBefore, bool toFather, string otherName, string? zone) => new(
        Kind: "appointment",
        Title: dayBefore
            ? new("ነገ ቀጠሮ አለዎት", "Appointment tomorrow")
            : new("ቀጠሮዎ በ1 ሰዓት ውስጥ ነው", "Appointment in 1 hour"),
        Body: Join(
            When(a.StartUtc, zone),
            toFather ? new($"ከ{otherName} ጋር", $"with {otherName}") : new("ከአባ ጋር", "with Father"),
            Where(a)),
        Url: toFather ? $"/schedule?appt={a.Id}" : $"/father?appt={a.Id}",
        Tag: $"appt-{a.Id}");
}
