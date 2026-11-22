using Microsoft.AspNetCore.SignalR;
using TheWay.Api.Hubs;

namespace TheWay.Api.Services.Notifications;

/// <summary>
/// The app is open: the message arrives over the existing SignalR connection
/// and shows as a toast (NotificationListener on the client). Both languages
/// are sent, so the toast follows whatever language the app is showing.
/// </summary>
public class InAppChannel : INotificationChannel
{
    private readonly IHubContext<QuoteHub> _hub;

    public InAppChannel(IHubContext<QuoteHub> hub) => _hub = hub;

    public string Name => "inApp";

    public bool Wants(Recipient recipient, bool everywhere) => recipient.Online;

    public async Task<int> SendAsync(Recipient recipient, Notice notice, CancellationToken cancellationToken)
    {
        await _hub.Clients.User(recipient.UserId.ToString()).SendAsync("Notification", new
        {
            kind = notice.Kind,
            title = new { am = notice.Title.Am, en = notice.Title.En },
            body = new { am = notice.Body.Am, en = notice.Body.En },
            url = notice.Url,
            urgent = notice.Urgent,
        }, cancellationToken);
        return 1;
    }
}
