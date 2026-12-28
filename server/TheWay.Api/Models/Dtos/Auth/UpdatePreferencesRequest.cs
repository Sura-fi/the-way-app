using System.ComponentModel.DataAnnotations;

namespace TheWay.Api.Models.Dtos.Auth;

/// <summary>
/// Device-reported preferences. The app sends these after login and whenever they
/// change, so the server can schedule reminders in the user's own time and write
/// notifications in their language. Null = leave unchanged.
/// </summary>
public class UpdatePreferencesRequest
{
    [MaxLength(64)]
    public string? TimeZone { get; set; }   // IANA id, e.g. "Africa/Addis_Ababa", "Europe/London"

    [MaxLength(5)]
    public string? Locale { get; set; }     // "am" or "en"
}
