namespace TheWay.Api.Services.Notifications;

/// <summary>
/// Adds up what NotificationService.SendAsync returns over a batch, for one log
/// line without names: "2 phone(s), 0 Telegram chat(s), 1 open app(s)". "Sent 3,
/// reaching 0 phones" in the server log is how a push problem shows itself.
/// </summary>
public sealed class ReachCount
{
    private readonly Dictionary<string, int> _total = new();

    public void Add(IReadOnlyDictionary<string, int> reached)
    {
        foreach (var (channel, count) in reached)
            _total[channel] = _total.GetValueOrDefault(channel) + count;
    }

    public override string ToString() =>
        $"{_total.GetValueOrDefault("push")} phone(s), {_total.GetValueOrDefault("telegram")} Telegram chat(s), {_total.GetValueOrDefault("inApp")} open app(s)";
}
