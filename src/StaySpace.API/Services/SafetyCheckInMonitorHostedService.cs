using StaySpace.Application.Features.Safety.Services;

namespace StaySpace.API.Services;

/// <summary>
/// Periodically processes overdue Women & Solo Safety check-ins in-process.
/// Paired with POST /api/v1/system/safety/process-overdue so IIS app-pool recycles never lose overdue escalations.
/// </summary>
public class SafetyCheckInMonitorHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<SafetyCheckInMonitorHostedService> _logger;

    public SafetyCheckInMonitorHostedService(
        IServiceScopeFactory scopeFactory,
        ILogger<SafetyCheckInMonitorHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var safetyService = scope.ServiceProvider.GetRequiredService<ISafetyService>();
                var result = await safetyService.ProcessOverdueCheckInsAsync(null, stoppingToken);
                if (result.EscalatedCount > 0)
                {
                    _logger.LogWarning(
                        "SafetyCheckInMonitor escalated {Count} overdue check-in(s) at {Utc}.",
                        result.EscalatedCount,
                        result.ProcessedAtUtc);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "SafetyCheckInMonitor encountered a non-fatal error; will retry next cycle.");
            }

            try
            {
                await Task.Delay(TimeSpan.FromSeconds(60), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
