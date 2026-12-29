using Microsoft.EntityFrameworkCore;
using TheWay.Api.Data;
using TheWay.Api.Services.Notifications;

namespace TheWay.Api.Services.Reminders;

public enum NudgeResult
{
    Sent,
    AlreadyToday,
    NotFound,
}

/// <summary>
/// Father's "Nudge" button: one reminder to one god child, at most once per
/// day of THAT child (their local date), using the same claim-then-send key as
/// the daily reminders.
/// </summary>
public sealed class NudgeService
{
    private readonly AppDbContext _db;
    private readonly NotificationService _notifications;

    public NudgeService(AppDbContext db, NotificationService notifications)
    {
        _db = db;
        _notifications = notifications;
    }

    public async Task<NudgeResult> NudgeAsync(Guid godChildId, CancellationToken cancellationToken = default)
    {
        var child = await _db.Users.AsNoTracking()
            .Where(u => u.Id == godChildId && u.Role == "GodChild" && u.IsActive)
            .Select(u => new { u.Id, u.TimeZone })
            .FirstOrDefaultAsync(cancellationToken);
        if (child == null) return NudgeResult.NotFound;

        var key = ReminderKeys.Nudge(UserClock.LocalToday(child.TimeZone));
        if (!await _notifications.TryClaimAsync(child.Id, key, cancellationToken))
            return NudgeResult.AlreadyToday;

        await _notifications.SendAsync(child.Id, ReminderTexts.Nudge, Delivery.Everywhere, cancellationToken);
        return NudgeResult.Sent;
    }
}
