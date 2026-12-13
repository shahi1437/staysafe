using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Community;
using StaySpace.Infrastructure.Persistence;
using WebPush;

namespace StaySpace.Infrastructure.Services;

public class PushNotificationService : IPushNotificationService
{
    private const int MaxDevicesPerUser = 10;
    private static readonly WebPushClient Client = new();

    // Browsers only ever hand out addresses on these hosts. Anything else could aim this server at a private address.
    private static readonly string[] PushHosts =
        { "fcm.googleapis.com", ".push.services.mozilla.com", ".notify.windows.com", ".push.apple.com" };

    private readonly StaySpaceDbContext _context;
    private readonly ILogger<PushNotificationService> _logger;
    private readonly VapidDetails? _vapid;

    public PushNotificationService(StaySpaceDbContext context, IConfiguration config, ILogger<PushNotificationService> logger)
    {
        _context = context;
        _logger = logger;
        var publicKey = config["WebPush:PublicKey"];
        var privateKey = config["WebPush:PrivateKey"];
        if (!string.IsNullOrWhiteSpace(publicKey) && !string.IsNullOrWhiteSpace(privateKey))
            _vapid = new VapidDetails(config["WebPush:Subject"] ?? "https://staysafe-bd.vercel.app", publicKey, privateKey);
    }

    public string? PublicKey => _vapid?.PublicKey;

    public static bool IsAllowedEndpoint(string? endpoint) =>
        Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps && uri.IsDefaultPort &&
        PushHosts.Any(h => h[0] == '.' ? uri.Host.EndsWith(h, StringComparison.OrdinalIgnoreCase) : uri.Host.Equals(h, StringComparison.OrdinalIgnoreCase));

    public async Task SubscribeAsync(Guid userId, PushSubscribeDto dto, CancellationToken ct = default)
    {
        if (_vapid == null)
            throw new ValidationException("Push notifications are not switched on for this site yet.");
        if (!IsAllowedEndpoint(dto.Endpoint) || dto.Endpoint.Length > 1000 || dto.P256dh.Length is 0 or > 200 || dto.Auth.Length is 0 or > 100)
            throw new ValidationException("This browser's push address is not supported.");

        // A shared device belongs to whoever switched it on last.
        await _context.PushSubscriptions.Where(s => s.Endpoint == dto.Endpoint).ExecuteDeleteAsync(ct);
        var old = await _context.PushSubscriptions.Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt).Skip(MaxDevicesPerUser - 1).Select(s => s.Id).ToListAsync(ct);
        if (old.Count > 0)
            await _context.PushSubscriptions.Where(s => old.Contains(s.Id)).ExecuteDeleteAsync(ct);

        _context.PushSubscriptions.Add(new PushSubscriptionRecord { UserId = userId, Endpoint = dto.Endpoint, P256dh = dto.P256dh, Auth = dto.Auth });
        await _context.SaveChangesAsync(ct);
    }

    public Task UnsubscribeAsync(Guid userId, string endpoint, CancellationToken ct = default) =>
        _context.PushSubscriptions.Where(s => s.UserId == userId && s.Endpoint == endpoint).ExecuteDeleteAsync(ct);

    public async Task SendAsync(Guid userId, string title, string body, string? url, CancellationToken ct = default)
    {
        if (_vapid == null) return;
        var devices = await _context.PushSubscriptions.AsNoTracking().Where(s => s.UserId == userId).ToListAsync(ct);
        if (devices.Count == 0) return;

        var payload = JsonSerializer.Serialize(new { title, body = Text.Clip(body, 180), url = url ?? "/notifications" });
        foreach (var device in devices)
        {
            try
            {
                await Client.SendNotificationAsync(new PushSubscription(device.Endpoint, device.P256dh, device.Auth), payload, _vapid, ct);
            }
            catch (WebPushException ex) when (ex.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
            {
                await _context.PushSubscriptions.Where(s => s.Id == device.Id).ExecuteDeleteAsync(ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "A push notification could not be delivered.");
            }
        }
    }
}
