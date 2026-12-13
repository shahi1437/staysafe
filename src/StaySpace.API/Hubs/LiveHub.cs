using System.Threading.Channels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.API.Hubs;

/// <summary>Tells open pages that something new arrived. Pages then load the content through the normal, checked API.</summary>
[Authorize]
public class LiveHub : Hub
{
}

public record OutgoingNotification(Guid UserId, string Title, string Message, string Category, string? Url);

public class NotificationQueue
{
    private readonly Channel<OutgoingNotification> _channel = Channel.CreateBounded<OutgoingNotification>(
        new BoundedChannelOptions(1000) { FullMode = BoundedChannelFullMode.DropOldest });

    public void Add(OutgoingNotification item) => _channel.Writer.TryWrite(item);
    public IAsyncEnumerable<OutgoingNotification> ReadAllAsync(CancellationToken ct) => _channel.Reader.ReadAllAsync(ct);
}

/// <summary>Every notification any service saves is picked up here, so no service has to know about push or live updates.</summary>
public class NotificationInterceptor : SaveChangesInterceptor
{
    private readonly NotificationQueue _queue;
    private List<OutgoingNotification> _pending = new();

    public NotificationInterceptor(NotificationQueue queue) => _queue = queue;

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        _pending = eventData.Context?.ChangeTracker.Entries<Notification>()
            .Where(e => e.State == EntityState.Added)
            .Select(e => new OutgoingNotification(e.Entity.UserId, e.Entity.Title, e.Entity.Message, e.Entity.Category, e.Entity.TargetUrl))
            .ToList() ?? new();
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    public override ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData eventData, int result, CancellationToken cancellationToken = default)
    {
        _pending.ForEach(_queue.Add);
        _pending = new();
        return base.SavedChangesAsync(eventData, result, cancellationToken);
    }

    public override Task SaveChangesFailedAsync(DbContextErrorEventData eventData, CancellationToken cancellationToken = default)
    {
        _pending = new();
        return base.SaveChangesFailedAsync(eventData, cancellationToken);
    }
}

public class NotificationDispatcher : BackgroundService
{
    private readonly NotificationQueue _queue;
    private readonly IHubContext<LiveHub> _hub;
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<NotificationDispatcher> _logger;

    public NotificationDispatcher(NotificationQueue queue, IHubContext<LiveHub> hub, IServiceScopeFactory scopes, ILogger<NotificationDispatcher> logger)
    {
        _queue = queue;
        _hub = hub;
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var item in _queue.ReadAllAsync(stoppingToken))
        {
            try
            {
                await _hub.Clients.User(item.UserId.ToString()).SendAsync("notification", new { item.Category, item.Url }, stoppingToken);

                await using var scope = _scopes.CreateAsyncScope();
                var context = scope.ServiceProvider.GetRequiredService<StaySpaceDbContext>();
                var preference = await context.NotificationPreferences.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == item.UserId, stoppingToken);
                var muted = preference != null && item.Category switch
                {
                    "NearbyAlert" => !preference.NearbyAlertsEnabled,
                    "Booking" => !preference.BookingAlertsEnabled,
                    "Payment" => !preference.PaymentAlertsEnabled,
                    _ => false
                };
                if (!muted)
                    await scope.ServiceProvider.GetRequiredService<IPushNotificationService>()
                        .SendAsync(item.UserId, item.Title, item.Message, item.Url, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "A notification could not be sent on.");
            }
        }
    }
}
