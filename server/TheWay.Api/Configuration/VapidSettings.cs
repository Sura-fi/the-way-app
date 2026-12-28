namespace TheWay.Api.Configuration;

/// <summary>
/// The server's VAPID keys: its signature on every Web Push message, so push
/// services (Google, Apple, Mozilla) know the message really comes from us.
/// The public key also goes to browsers when they subscribe.
///
/// Secrets: never in appsettings.json. Production: env vars Vapid__PublicKey,
/// Vapid__PrivateKey, Vapid__Subject. Local: dotnet user-secrets.
/// Missing keys only turn phone notifications off; the rest of the app runs.
/// </summary>
public class VapidSettings
{
    public const string SectionName = "Vapid";

    public string PublicKey { get; set; } = string.Empty;
    public string PrivateKey { get; set; } = string.Empty;
    /// <summary>A contact for push services: the site URL or a mailto: address.</summary>
    public string Subject { get; set; } = string.Empty;

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(PublicKey) && !string.IsNullOrWhiteSpace(PrivateKey) && !string.IsNullOrWhiteSpace(Subject);
}
