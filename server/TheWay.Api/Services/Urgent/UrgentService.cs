using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TheWay.Api.Configuration;
using TheWay.Api.Data;
using TheWay.Api.Hubs;
using TheWay.Api.Models.Domain;
using TheWay.Api.Models.Dtos.Urgent;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Urgent;

public enum UrgentSendStatus
{
    Sent,
    OverLimit,
    NoRecipient,
}

public sealed record UrgentSendResult(
    UrgentSendStatus Status,
    UrgentMessageResponse? Message = null,
    DateTime? ResetsAt = null);

/// <summary>
/// Urgent messages: send (within the limit), inbox, sent, mark read, quota.
///
/// The limit is "count, then insert". Two taps at the same moment would both
/// count 2 of 3 and both insert, so the count and the insert run in one
/// transaction holding a per-sender lock (pg_advisory_xact_lock): the second
/// request waits until the first commits, then counts 3.
/// </summary>
public sealed class UrgentService
{
    private readonly AppDbContext _db;
    private readonly UserService _users;
    private readonly NotificationService _notifications;
    private readonly IHubContext<QuoteHub> _hub;
    private readonly UrgentSettings _settings;

    public UrgentService(
        AppDbContext db,
        UserService users,
        NotificationService notifications,
        IHubContext<QuoteHub> hub,
        IOptions<UrgentSettings> settings)
    {
        _db = db;
        _users = users;
        _notifications = notifications;
        _hub = hub;
        _settings = settings.Value;
    }

    private (int Limit, TimeSpan Window) LimitFor(bool isPriest) => isPriest
        ? (_settings.PriestPerDay, TimeSpan.FromDays(1))
        : (_settings.GodChildPerWeek, TimeSpan.FromDays(7));

    public async Task<UrgentSendResult> SendAsync(
        Guid senderId, bool senderIsPriest, string content, Guid? recipientId, CancellationToken ct = default)
    {
        // A god child always writes to Father; Father names an active god child.
        Guid? to = senderIsPriest
            ? await _db.Users.AsNoTracking()
                .Where(u => u.Id == recipientId && u.Role == "GodChild" && u.IsActive)
                .Select(u => (Guid?)u.Id)
                .FirstOrDefaultAsync(ct)
            : await _users.GetFatherIdAsync(ct);
        if (to == null) return new UrgentSendResult(UrgentSendStatus.NoRecipient);

        var (limit, window) = LimitFor(senderIsPriest);
        var message = new UrgentMessage
        {
            Id = Guid.NewGuid(),
            SenderId = senderId,
            RecipientId = to.Value,
            Content = content,
            CreatedAt = DateTime.UtcNow,
        };

        await using (var tx = await _db.Database.BeginTransactionAsync(ct))
        {
            // Held until commit/rollback: one send per sender at a time.
            var lockKey = $"urgent:{senderId}";
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0))", ct);

            var since = message.CreatedAt - window;
            var recent = await _db.UrgentMessages.AsNoTracking()
                .Where(m => m.SenderId == senderId && m.CreatedAt > since)
                .OrderBy(m => m.CreatedAt)
                .Select(m => m.CreatedAt)
                .ToListAsync(ct);
            if (recent.Count >= limit)
            {
                // The next one frees up when enough of these leave the window.
                var resetsAt = recent[recent.Count - limit] + window;
                return new UrgentSendResult(UrgentSendStatus.OverLimit, ResetsAt: resetsAt);
            }

            _db.UrgentMessages.Add(message);
            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }

        // Tell the recipient only after the message is safely stored.
        var names = await NamesAsync([senderId, to.Value], ct);
        var senderName = names.GetValueOrDefault(senderId, "");
        await _notifications.SendAsync(to.Value, new Notice(
            Kind: "urgent",
            Title: senderIsPriest
                ? new LocalizedText("ከአባ አስቸኳይ መልእክት", "Urgent message from Father")
                : new LocalizedText($"አስቸኳይ መልእክት፦ {senderName}", $"Urgent message from {senderName}"),
            Body: new LocalizedText(content, content),
            Url: senderIsPriest ? $"/father?urgent={message.Id}" : $"/urgent?id={message.Id}",
            Urgent: true,
            Tag: $"urgent-{message.Id}",
            Sensitive: true), cancellationToken: ct);

        return new UrgentSendResult(UrgentSendStatus.Sent, ToResponse(message, names, senderIsPriest));
    }

    /// <summary>Messages to this person: unread first, then newest.</summary>
    public async Task<List<UrgentMessageResponse>> InboxAsync(Guid userId, CancellationToken ct = default) =>
        await ListAsync(_db.UrgentMessages.Where(m => m.RecipientId == userId)
            .OrderBy(m => m.ReadAt != null).ThenByDescending(m => m.CreatedAt), ct);

    /// <summary>Messages from this person, newest first (with ReadAt, so they see "Seen").</summary>
    public async Task<List<UrgentMessageResponse>> SentAsync(Guid userId, CancellationToken ct = default) =>
        await ListAsync(_db.UrgentMessages.Where(m => m.SenderId == userId)
            .OrderByDescending(m => m.CreatedAt), ct);

    private async Task<List<UrgentMessageResponse>> ListAsync(IQueryable<UrgentMessage> query, CancellationToken ct) =>
        await query.AsNoTracking()
            .Take(50)
            .Select(m => new UrgentMessageResponse
            {
                Id = m.Id,
                SenderId = m.SenderId,
                SenderName = m.Sender.FormalName,
                RecipientId = m.RecipientId,
                RecipientName = m.Recipient.FormalName,
                FromFather = m.Sender.Role == "Priest",
                Content = m.Content,
                CreatedAt = m.CreatedAt,
                ReadAt = m.ReadAt,
            })
            .ToListAsync(ct);

    /// <summary>Only the recipient can mark it read. False = no such message for them.</summary>
    public async Task<bool> MarkReadAsync(Guid id, Guid userId, CancellationToken ct = default)
    {
        var message = await _db.UrgentMessages
            .FirstOrDefaultAsync(m => m.Id == id && m.RecipientId == userId, ct);
        if (message == null) return false;
        if (message.ReadAt != null) return true; // already read: nothing to do

        message.ReadAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        // The sender's open app turns "Sent" into "Seen" at once.
        await _hub.Clients.User(message.SenderId.ToString())
            .SendAsync("UrgentRead", new { id = message.Id, readAt = message.ReadAt }, ct);
        return true;
    }

    public async Task<UrgentQuotaResponse> QuotaAsync(Guid userId, bool isPriest, CancellationToken ct = default)
    {
        var (limit, window) = LimitFor(isPriest);
        var since = DateTime.UtcNow - window;
        var recent = await _db.UrgentMessages.AsNoTracking()
            .Where(m => m.SenderId == userId && m.CreatedAt > since)
            .OrderBy(m => m.CreatedAt)
            .Select(m => m.CreatedAt)
            .ToListAsync(ct);
        DateTime? resetsAt = recent.Count >= limit ? recent[recent.Count - limit] + window : null;
        return new UrgentQuotaResponse(Math.Min(recent.Count, limit), limit, resetsAt);
    }

    public Task<int> UnreadCountAsync(Guid userId, CancellationToken ct = default) =>
        _db.UrgentMessages.CountAsync(m => m.RecipientId == userId && m.ReadAt == null, ct);

    private async Task<Dictionary<Guid, string>> NamesAsync(Guid[] ids, CancellationToken ct) =>
        await _db.Users.AsNoTracking()
            .Where(u => ids.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FormalName, ct);

    private static UrgentMessageResponse ToResponse(UrgentMessage m, Dictionary<Guid, string> names, bool fromFather) => new()
    {
        Id = m.Id,
        SenderId = m.SenderId,
        SenderName = names.GetValueOrDefault(m.SenderId, ""),
        RecipientId = m.RecipientId,
        RecipientName = names.GetValueOrDefault(m.RecipientId, ""),
        FromFather = fromFather,
        Content = m.Content,
        CreatedAt = m.CreatedAt,
        ReadAt = m.ReadAt,
    };
}
