using StaySpace.Application.Features.Safety.Services;

namespace StaySpace.API.Services;

/// <summary>Checks every minute for safety timers that ran out without an "I am OK".</summary>
public class SafetyWatchHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<SafetyWatchHostedService> _logger;

    public SafetyWatchHostedService(IServiceScopeFactory scopes, ILogger<SafetyWatchHostedService> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = _scopes.CreateAsyncScope();
                var raised = await scope.ServiceProvider.GetRequiredService<ISafetyService>().ProcessOverdueCheckInsAsync(null, stoppingToken);
                if (raised > 0) _logger.LogWarning("{Count} safety timer(s) ran out; contacts were alerted.", raised);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "The safety timer check failed and will run again in a minute.");
            }
        }
    }
}
