using StaySpace.Application.Features.Billing.Services;

namespace StaySpace.API.Services;

public class RentAlertHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RentAlertHostedService> _logger;

    public RentAlertHostedService(IServiceScopeFactory scopeFactory, ILogger<RentAlertHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(20), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        do
        {
            try
            {
                await using var scope = _scopeFactory.CreateAsyncScope();
                var billing = scope.ServiceProvider.GetRequiredService<IBillingService>();
                var res = await billing.EnsureMonthlyRentCycleAndAlertsAsync(null, null, false, null, stoppingToken);
                if (res.InvoicesGenerated > 0 || res.NotificationsSent > 0 || res.MarkedOverdue > 0)
                {
                    _logger.LogInformation(
                        "Rent cycle check ({Cycle}): {Inv} invoices, {Notif} alerts, {Overdue} overdue.",
                        res.CycleLabel, res.InvoicesGenerated, res.NotificationsSent, res.MarkedOverdue);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Scheduled rent alert cycle encountered a non-fatal error.");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
