using TheWay.Api.Services.Appointments;

namespace TheWay.Api.Services.Reminders;

/// <summary>
/// The server's alarm clock: wakes up once a minute and runs the reminder jobs.
///
/// A hosted service lives as long as the app (a singleton), but the jobs need a
/// database context, which lives for one unit of work (scoped). So every tick
/// opens its own DI scope, like ReviewCleanupService does, and each job runs in
/// its own try/catch: one failing job (or a database hiccup) never stops the
/// clock or the other jobs.
///
/// Turn it off with Reminders:Enabled=false (e.g. on a second test copy of the API).
/// </summary>
public sealed class ReminderSchedulerService : BackgroundService
{
    private static readonly TimeSpan Tick = TimeSpan.FromMinutes(1);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _config;
    private readonly ILogger<ReminderSchedulerService> _logger;

    public ReminderSchedulerService(
        IServiceScopeFactory scopeFactory,
        IConfiguration config,
        ILogger<ReminderSchedulerService> logger)
    {
        _scopeFactory = scopeFactory;
        _config = config;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_config.GetValue("Reminders:Enabled", true))
        {
            _logger.LogInformation("Reminders are turned off (Reminders:Enabled=false).");
            return;
        }

        // PeriodicTimer: ticks every minute without drifting, and never runs two
        // ticks at once (a slow tick just delays the next one).
        using var timer = new PeriodicTimer(Tick);
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await RunAsync<DailyReminders>(
                    "daily reminders", (job, ct) => job.RunAsync(DateTime.UtcNow, ct), stoppingToken);
                await RunAsync<AppointmentReminders>(
                    "appointment reminders", (job, ct) => job.RunAsync(DateTime.UtcNow, ct), stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is shutting down.
        }
    }

    private async Task RunAsync<TJob>(string name, Func<TJob, CancellationToken, Task> run, CancellationToken ct)
        where TJob : notnull
    {
        try
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            await run(scope.ServiceProvider.GetRequiredService<TJob>(), ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            _logger.LogError(ex, "The {Job} job failed; trying again next minute.", name);
        }
    }
}
