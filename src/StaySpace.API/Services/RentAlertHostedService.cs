using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Application.Features.Safety.Services;
using StaySpace.Infrastructure.Services;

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
                var safety = scope.ServiceProvider.GetRequiredService<ISafetyService>();
                var expired = await scope.ServiceProvider.GetRequiredService<IBookingService>().ExpireUnansweredRequestsAsync(stoppingToken);
                if (expired > 0) _logger.LogInformation("{Count} unanswered booking request(s) expired.", expired);
                var (asked, hidden) = await scope.ServiceProvider.GetRequiredService<ListingTrustService>().CheckFreshnessAsync(null, stoppingToken);
                if (asked + hidden > 0) _logger.LogInformation("Listings: {Asked} owner(s) asked, {Hidden} hidden.", asked, hidden);
                var told = await scope.ServiceProvider.GetRequiredService<HomeMarketService>().NotifyWaitingAsync(stoppingToken);
                var reminded = await scope.ServiceProvider.GetRequiredService<HomeLifeService>().RemindMoversAsync(null, stoppingToken);
                if (told + reminded > 0) _logger.LogInformation("{Told} waiting people told, {Reminded} movers reminded.", told, reminded);
                var res = await billing.EnsureMonthlyRentCycleAndAlertsAsync(null, null, false, null, stoppingToken);
                var sosCount = await safety.ProcessOverdueCheckInsAsync(null, stoppingToken);
                if (res.InvoicesGenerated > 0 || res.NotificationsSent > 0 || res.MarkedOverdue > 0 || sosCount > 0)
                {
                    _logger.LogInformation(
                        "Periodic cycle ({Cycle}): {Inv} invoices, {Notif} alerts, {Overdue} overdue, {Sos} safety timers escalated.",
                        res.CycleLabel, res.InvoicesGenerated, res.NotificationsSent, res.MarkedOverdue, sosCount);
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
