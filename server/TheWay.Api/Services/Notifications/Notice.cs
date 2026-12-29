using TheWay.Api.Models.Domain;

namespace TheWay.Api.Services.Notifications;

/// <summary>Text in both app languages; each channel picks the recipient's.</summary>
public record LocalizedText(string Am, string En)
{
    public string For(string? locale) => locale == "en" ? En : Am;
}

/// <summary>
/// One thing to tell one person, independent of how it's delivered.
/// Kind names what it is ("test", "reminder", "nudge", "urgent", "appointment").
/// Url is where a tap goes inside the app.
/// Sensitive: the body is private (an urgent message's text). Channels that
/// keep messages readable on someone else's servers (Telegram) send only the
/// title and "open the app to read it"; in-app and phone push (end-to-end
/// encrypted to the device) carry the text.
/// </summary>
public record Notice(
    string Kind,
    LocalizedText Title,
    LocalizedText Body,
    string Url,
    bool Urgent = false,
    int? Badge = null,
    string? Tag = null,
    bool Sensitive = false);

/// <summary>
/// Auto: an open app gets the in-app message only; otherwise the phone and
/// Telegram channels. Everywhere: every channel the person turned on (urgent
/// messages, reminders, Father's nudge, and the "send a test" button). An app
/// left open on another device counts as open, so anything the person must not
/// miss goes Everywhere.
/// </summary>
public enum Delivery
{
    Auto,
    Everywhere,
}

/// <summary>Who is being told, and what they chose.</summary>
public record Recipient(Guid UserId, string Locale, bool Online, NotificationSettings Settings);

/// <summary>
/// One way of reaching a person (adapter/strategy pattern): in-app, phone
/// push, later Telegram. NotificationService asks each channel whether it
/// should carry a notice, then hands it over. A new channel is one new class
/// registered in Program.cs; nothing else changes.
/// </summary>
public interface INotificationChannel
{
    /// <summary>"inApp", "push", "telegram": the key in a send result.</summary>
    string Name { get; }

    /// <summary>Should this channel carry the notice to this person?</summary>
    bool Wants(Recipient recipient, bool everywhere);

    /// <summary>Delivers it; returns how many devices or chats it reached.</summary>
    Task<int> SendAsync(Recipient recipient, Notice notice, CancellationToken cancellationToken);
}
