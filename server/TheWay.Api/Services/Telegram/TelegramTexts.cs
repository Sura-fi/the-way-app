using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Telegram;

/// <summary>
/// What the bot says. A chat linked to an account gets that account's language;
/// a chat we don't know gets both (Amharic first).
/// </summary>
public static class TelegramTexts
{
    public static readonly LocalizedText Linked = new(
        "✅ ተገናኝቷል። የመንገዱ ማሳወቂያዎች ከአሁን ጀምሮ እዚህ ይደርሱዎታል።\nለማቋረጥ /stop ይላኩ።",
        "✅ Connected. You'll get The Way's notifications here from now on.\nSend /stop to disconnect.");

    public static readonly LocalizedText LinkInvalid = new(
        "ይህ ሊንክ ጊዜው አልፏል ወይም ቀድሞ ጥቅም ላይ ውሏል። በመተግበሪያው ውስጥ ማሳወቂያዎችን ከፍተው «ቴሌግራም አገናኝ» የሚለውን እንደገና ይንኩ።",
        "This link has expired or was already used. In the app, open Notifications and tap \"Connect Telegram\" again.");

    public static readonly LocalizedText Welcome = new(
        "ሰላም! እኔ የመንገዱ ማሳወቂያ ቦት ነኝ። ለማገናኘት በመተግበሪያው ውስጥ ማሳወቂያዎችን ከፍተው «ቴሌግራም አገናኝ» የሚለውን ይንኩ።",
        "Hello! I'm The Way's notification bot. To connect, open Notifications in the app and tap \"Connect Telegram\".");

    public static readonly LocalizedText AlreadyLinked = new(
        "ይህ ቻት ከመንገዱ ጋር ተገናኝቷል፤ ማሳወቂያዎች እዚህ ይደርሳሉ። ለማቋረጥ /stop ይላኩ።",
        "This chat is connected to The Way; notifications arrive here. Send /stop to disconnect.");

    public static readonly LocalizedText Stopped = new(
        "ተቋርጧል። ከአሁን በኋላ ማሳወቂያዎችን እዚህ አልልክም። እንደገና ለማገናኘት በመተግበሪያው ውስጥ «ቴሌግራም አገናኝ» የሚለውን ይንኩ።",
        "Disconnected. I won't send notifications here any more. To reconnect, tap \"Connect Telegram\" in the app.");

    public static readonly LocalizedText NotLinked = new(
        "ይህ ቻት ከማንም መለያ ጋር አልተገናኘም።",
        "This chat isn't connected to any account.");

    public static readonly LocalizedText DisconnectedInApp = new(
        "ቴሌግራም በመተግበሪያው ውስጥ ተቋርጧል። ማሳወቂያዎች ከእንግዲህ እዚህ አይደርሱም።",
        "Telegram was disconnected in the app. Notifications won't arrive here any more.");

    public static readonly LocalizedText Open = new("መንገዱን ክፈት", "Open The Way");
    /// <summary>In place of a private message's text (Notice.Sensitive).</summary>
    public static readonly LocalizedText OpenToRead = new("መልእክቱን ለማንበብ መንገዱን ይክፈቱ።", "Open The Way to read it.");

    /// <summary>The account's language, or both languages when we don't know whose chat it is.</summary>
    public static string For(LocalizedText text, string? locale) =>
        locale == null ? $"{text.Am}\n\n{text.En}" : text.For(locale);
}
