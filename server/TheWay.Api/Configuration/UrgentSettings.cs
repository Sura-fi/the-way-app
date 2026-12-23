namespace TheWay.Api.Configuration;

/// <summary>
/// How many urgent messages each side may send. A god child: GodChildPerWeek in
/// any rolling 7 days (shown in the app). Father: a hidden safety cap per rolling
/// 24 hours, so a stuck button or a stolen phone can't flood everyone.
/// Environment variables: Urgent__GodChildPerWeek, Urgent__PriestPerDay.
/// </summary>
public class UrgentSettings
{
    public const string SectionName = "Urgent";

    public int GodChildPerWeek { get; set; } = 3;
    public int PriestPerDay { get; set; } = 20;
}
