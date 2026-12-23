using System.Globalization;
using TheWay.Api.Models.Domain;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Reminders;

/// <summary>
/// The once-a-day keys in NotificationLogs. A key names one notification for one
/// person on one of THEIR days ("evening:2026-12-24"), so the unique
/// (UserId, Key) index lets each be sent only once.
/// </summary>
public static class ReminderKeys
{
    public static string Morning(DateOnly localDate) => $"morning:{Day(localDate)}";
    public static string Evening(DateOnly localDate) => $"evening:{Day(localDate)}";
    public static string Nudge(DateOnly localDate) => $"nudge:{Day(localDate)}";

    // Invariant: the key must never depend on the server's language settings.
    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}

/// <summary>What the reminders say, in both app languages.</summary>
public static class ReminderTexts
{
    public static Notice Morning(string readingAm, string readingEn) => new(
        Kind: "reminder",
        Title: new LocalizedText("እንደምን አደሩ", "Good morning"),
        Body: string.IsNullOrEmpty(readingEn)
            ? new LocalizedText("ቀኑን በጸሎት ይጀምሩ።", "Start the day with prayer.")
            : new LocalizedText($"የዛሬ ንባብ፦ {readingAm}", $"Today's reading: {readingEn}"),
        Url: "/bible",
        Tag: "reminder-morning");

    public static Notice Evening(int done)
    {
        var left = DailyLog.ActivityCount - done;
        return new Notice(
            Kind: "reminder",
            Title: new LocalizedText("የዛሬ ሂደት", "Today's progress"),
            Body: done == 0
                ? new LocalizedText("ዛሬ እስካሁን ምንም አልተመዘገበም። ገና ጊዜ አለ።", "Nothing ticked yet today. There's still time.")
                : new LocalizedText(
                    $"ከ{DailyLog.ActivityCount} ተግባራት {done} ተደርገዋል፤ {left} ይቀራሉ።",
                    $"{done} of {DailyLog.ActivityCount} done, {left} left."),
            Url: "/today",
            Badge: left,
            Tag: "reminder-evening");
    }

    public static readonly Notice Nudge = new(
        Kind: "nudge",
        Title: new LocalizedText("ከአባ ማስታወሻ", "A reminder from Father"),
        Body: new LocalizedText("አባ የዛሬውን ተግባራት እንዲሞሉ ያስታውስዎታል።", "Father reminds you to fill in today's checklist."),
        Url: "/today",
        Tag: "nudge");
}
