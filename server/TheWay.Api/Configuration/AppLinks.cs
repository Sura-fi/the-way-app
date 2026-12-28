namespace TheWay.Api.Configuration;

/// <summary>
/// The web app's public address, for links the server sends outside the app
/// (Telegram messages). App__PublicUrl per environment: the Vercel site in
/// production, the beta site on staging, http://localhost:3000 locally.
/// </summary>
public class AppLinks
{
    public const string SectionName = "App";

    public string PublicUrl { get; set; } = string.Empty;

    /// <summary>"/me/settings" → "https://the-way-app.vercel.app/me/settings".</summary>
    public string Absolute(string path) => PublicUrl.TrimEnd('/') + "/" + path.TrimStart('/');
}
