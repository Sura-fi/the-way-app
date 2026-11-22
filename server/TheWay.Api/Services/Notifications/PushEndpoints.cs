namespace TheWay.Api.Services.Notifications;

/// <summary>
/// Which push addresses we accept. When we send a notification, OUR server makes
/// an HTTPS request to the address the browser gave us. If any address were
/// accepted, someone could register "http://localhost:5432/…" or a private
/// network address and make our server send requests there for them
/// (server-side request forgery, SSRF). So only the real push services are allowed.
/// </summary>
public static class PushEndpoints
{
    // Chrome, Edge (Android), Samsung, Opera → Google; Firefox → Mozilla;
    // Safari/iOS → Apple; Edge on Windows → Microsoft.
    private static readonly string[] Hosts =
    {
        "fcm.googleapis.com",
        "android.googleapis.com",
        "push.services.mozilla.com",
        "push.apple.com",
        "notify.windows.com",
    };

    public static bool IsAllowed(string? endpoint)
    {
        if (string.IsNullOrWhiteSpace(endpoint) || endpoint.Length > 1000) return false;
        if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri)) return false;
        if (uri.Scheme != Uri.UriSchemeHttps || !uri.IsDefaultPort) return false;
        var host = uri.Host.ToLowerInvariant();
        return Hosts.Any(h => host == h || host.EndsWith("." + h, StringComparison.Ordinal));
    }
}
