using System.Net;
using System.Net.Sockets;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public record SignInRow(Guid Id, string FullName, string Email, string Role, bool Success, string Device, string Network, DateTime At);
public record SignInPage(List<SignInRow> Items, int TotalCount, int TotalPages, int PeopleToday, int FailedToday);

/// <summary>Who signed in, when and from what kind of device.</summary>
public sealed class SignInLog(StaySpaceDbContext db)
{
    public const int DaysKept = 90;
    private static DateTime _lastCleaned = DateTime.MinValue;

    public async Task AddAsync(UserDto? user, string? typedEmail, string? userAgent, string? address, CancellationToken ct = default)
    {
        db.SignInRecords.Add(new SignInRecord
        {
            UserId = user?.Id, Success = user != null,
            Email = Text.Clip(user?.Email ?? typedEmail, 150), FullName = Text.Clip(user?.FullName, 100),
            Role = user?.Role.ToString() ?? string.Empty, Device = Device(userAgent), Network = Network(address)
        });
        await db.SaveChangesAsync(ct);

        if (DateTime.UtcNow - _lastCleaned < TimeSpan.FromHours(12)) return;
        _lastCleaned = DateTime.UtcNow;
        var limit = DateTime.UtcNow.AddDays(-DaysKept);
        await db.SignInRecords.Where(x => x.CreatedAt < limit).ExecuteDeleteAsync(ct);
    }

    public async Task<SignInPage> ListAsync(int page, int size, string? search, string? role, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        size = Math.Clamp(size, 1, 100);
        var all = db.SignInRecords.AsNoTracking();
        // The day starts at midnight in Bangladesh.
        var today = DateTime.UtcNow.AddHours(6).Date.AddHours(-6);
        var people = await all.Where(x => x.Success && x.CreatedAt >= today).Select(x => x.UserId).Distinct().CountAsync(ct);
        var failed = await all.CountAsync(x => !x.Success && x.CreatedAt >= today, ct);

        if (role == "Failed") all = all.Where(x => !x.Success);
        else if (!string.IsNullOrWhiteSpace(role)) all = all.Where(x => x.Role == role);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            all = all.Where(x => x.Email.ToLower().Contains(s) || x.FullName.ToLower().Contains(s));
        }
        var total = await all.CountAsync(ct);
        var items = await all.OrderByDescending(x => x.CreatedAt).Skip((page - 1) * size).Take(size)
            .Select(x => new SignInRow(x.Id, x.FullName, x.Email, x.Role, x.Success, x.Device, x.Network, x.CreatedAt)).ToListAsync(ct);
        return new SignInPage(items, total, (int)Math.Ceiling(total / (double)size), people, failed);
    }

    public static string Device(string? agent)
    {
        if (string.IsNullOrWhiteSpace(agent)) return "Unknown";
        bool Has(string s) => agent.Contains(s, StringComparison.OrdinalIgnoreCase);
        var system = Has("Android") ? "Android" : Has("iPhone") || Has("iPad") ? "iPhone/iPad" : Has("Windows") ? "Windows" : Has("Mac OS") ? "Mac" : Has("Linux") ? "Linux" : "Other";
        var browser = Has("Edg") ? "Edge" : Has("OPR/") ? "Opera" : Has("SamsungBrowser") ? "Samsung Internet" : Has("Firefox") || Has("FxiOS") ? "Firefox"
            : Has("Chrome") || Has("CriOS") ? "Chrome" : Has("Safari") ? "Safari" : "Other browser";
        return $"{system}, {browser}";
    }

    /// <summary>Enough to notice a strange network, not enough to point at one household.</summary>
    public static string Network(string? address)
    {
        if (!IPAddress.TryParse(address, out var ip)) return string.Empty;
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        var b = ip.GetAddressBytes();
        return ip.AddressFamily == AddressFamily.InterNetwork ? $"{b[0]}.{b[1]}.{b[2]}.x" : $"{b[0]:x2}{b[1]:x2}:{b[2]:x2}{b[3]:x2}:{b[4]:x2}{b[5]:x2}::x";
    }
}
