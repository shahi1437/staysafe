using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class RentInsightService : IRentInsightService
{
    /// <summary>Below this many listings an average says more about single homes than about the area.</summary>
    public const int MinimumSample = 5;
    private const int MinimumMonthlySample = 3;
    private const int MinimumReplies = 3;

    private readonly StaySpaceDbContext _context;

    public RentInsightService(StaySpaceDbContext context) => _context = context;

    internal sealed record RentPoint(Guid Id, string Area, string City, RentalTarget Target, decimal Rent, DateTime CreatedAt);

    internal static async Task<List<RentPoint>> LoadRentsAsync(StaySpaceDbContext context, CancellationToken ct) =>
        await context.Properties.AsNoTracking()
            .Where(p => p.IsApproved && !p.IsDeleted && p.BaseRent > 0)
            .Select(p => new RentPoint(p.Id, p.Area, p.City, p.RentalTarget, p.BaseRent, p.CreatedAt))
            .ToListAsync(ct);

    public async Task<List<RentIndexRowDto>> GetRentIndexAsync(string? city, string? area, CancellationToken ct = default)
    {
        var rents = await LoadRentsAsync(_context, ct);
        if (!string.IsNullOrWhiteSpace(city))
            rents = rents.Where(r => r.City.Contains(city.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();
        if (!string.IsNullOrWhiteSpace(area))
            rents = rents.Where(r => r.Area.Contains(area.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();

        var now = DateTime.UtcNow;
        // A seat and a whole flat are never averaged together.
        return rents
            .GroupBy(r => (Area: Key(r.Area), City: Key(r.City), r.Target))
            .Select(g =>
            {
                var values = g.Select(r => r.Rent).ToList();
                var enough = values.Count >= MinimumSample;
                return new RentIndexRowDto
                {
                    Area = g.First().Area.Trim(),
                    City = g.First().City.Trim(),
                    RentalTarget = g.Key.Target.ToString(),
                    SampleSize = values.Count,
                    HasEnoughData = enough,
                    AverageRent = enough ? Math.Round(values.Average()) : null,
                    MedianRent = enough ? Median(values) : null,
                    LowestRent = enough ? values.Min() : null,
                    HighestRent = enough ? values.Max() : null,
                    Trend = enough ? BuildTrend(g, now) : new()
                };
            })
            .OrderByDescending(r => r.HasEnoughData)
            .ThenByDescending(r => r.SampleSize)
            .ThenBy(r => r.Area)
            .ToList();
    }

    public async Task<ListingInsightDto> GetListingInsightAsync(Guid propertyId, CancellationToken ct = default)
    {
        var listing = await _context.Properties.AsNoTracking()
            .Where(p => p.Id == propertyId && p.IsApproved && !p.IsDeleted)
            .Select(p => new { p.Id, p.OwnerId, p.Area, p.City, p.RentalTarget, p.BaseRent })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Property not found.");

        var rents = await LoadRentsAsync(_context, ct);
        var typical = FindTypicalRent(rents, listing.Id, listing.Area, listing.City, listing.RentalTarget);
        var (minutes, samples) = await GetOwnerReplyTimeAsync(listing.OwnerId, ct);

        return new ListingInsightDto
        {
            TypicalRent = typical.Median,
            SampleSize = typical.Sample,
            ComparedWith = typical.Place,
            IsUnusuallyLow = IsUnusuallyLow(listing.BaseRent, typical.Median),
            OwnerReplyMinutes = minutes,
            OwnerReplySamples = samples
        };
    }

    public async Task<SiteStatsDto> GetSiteStatsAsync(CancellationToken ct = default)
    {
        var listed = _context.Properties.AsNoTracking().Where(p => p.IsApproved && p.IsActive && !p.IsDeleted);
        return new SiteStatsDto
        {
            Listings = await listed.CountAsync(ct),
            VerifiedOwners = await _context.Users.CountAsync(u => u.Role == UserRole.Owner && u.IsVerified && !u.IsDeleted, ct),
            Residents = await _context.Seats.CountAsync(s => s.Status == SeatStatus.Occupied && !s.IsDeleted, ct),
            FreeUnits = await listed.SelectMany(p => p.Rooms).SelectMany(r => r.Seats).CountAsync(s => s.Status == SeatStatus.Available && !s.IsDeleted, ct)
        };
    }

    public async Task<List<AreaSummaryDto>> GetAreasAsync(CancellationToken ct = default)
    {
        var rows = await _context.Properties.AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted && p.Area != "")
            .Select(p => new { p.Area, p.City })
            .ToListAsync(ct);

        return rows
            .GroupBy(r => (Key(r.Area), Key(r.City)))
            .Select(g => new AreaSummaryDto { Area = g.First().Area.Trim(), City = g.First().City.Trim(), ListingCount = g.Count() })
            .OrderByDescending(a => a.ListingCount)
            .ThenBy(a => a.Area)
            .ToList();
    }

    /// <summary>Median of comparable listings: the same area if it has enough of them, otherwise the same city.</summary>
    internal static (decimal? Median, int Sample, string Place) FindTypicalRent(
        List<RentPoint> rents, Guid exceptId, string area, string city, RentalTarget target)
    {
        var comparable = rents.Where(r => r.Id != exceptId && r.Target == target && Key(r.City) == Key(city)).ToList();
        var sameArea = comparable.Where(r => Key(r.Area) == Key(area)).Select(r => r.Rent).ToList();
        if (sameArea.Count >= MinimumSample)
            return (Median(sameArea), sameArea.Count, area);

        var sameCity = comparable.Select(r => r.Rent).ToList();
        return sameCity.Count >= MinimumSample
            ? (Median(sameCity), sameCity.Count, city)
            : (null, sameCity.Count, city);
    }

    internal static bool IsUnusuallyLow(decimal rent, decimal? typical) => typical is > 0 && rent < typical * 0.5m;

    private async Task<(int? Minutes, int Samples)> GetOwnerReplyTimeAsync(Guid ownerId, CancellationToken ct)
    {
        var since = DateTime.UtcNow.AddDays(-90);
        var messages = await (from m in _context.ChatMessages.AsNoTracking()
                              join c in _context.ChatConversations.AsNoTracking() on m.ConversationId equals c.Id
                              where c.OwnerId == ownerId && m.SentAt > since && !m.IsDeleted
                              orderby m.ConversationId, m.SentAt
                              select new { m.ConversationId, m.SenderId, m.SentAt })
            .ToListAsync(ct);

        var waits = new List<decimal>();
        foreach (var conversation in messages.GroupBy(m => m.ConversationId))
        {
            DateTime? waitingSince = null;
            foreach (var message in conversation)
            {
                if (message.SenderId != ownerId)
                    waitingSince ??= message.SentAt;
                else if (waitingSince is { } asked)
                {
                    waits.Add((decimal)(message.SentAt - asked).TotalMinutes);
                    waitingSince = null;
                }
            }
        }

        return waits.Count >= MinimumReplies ? ((int)Math.Ceiling(Median(waits)), waits.Count) : (null, waits.Count);
    }

    private static List<RentTrendPointDto> BuildTrend(IEnumerable<RentPoint> rents, DateTime now)
    {
        var byMonth = rents.ToLookup(r => Text.AsUtc(r.CreatedAt).ToString("yyyy-MM"));
        return Enumerable.Range(0, 6)
            .Select(i => now.AddMonths(i - 5).ToString("yyyy-MM"))
            .Select(month =>
            {
                var values = byMonth[month].Select(r => r.Rent).ToList();
                return new RentTrendPointDto
                {
                    Month = month,
                    SampleSize = values.Count,
                    AverageRent = values.Count >= MinimumMonthlySample ? Math.Round(values.Average()) : null
                };
            })
            .ToList();
    }

    internal static decimal Median(List<decimal> values)
    {
        var sorted = values.OrderBy(v => v).ToList();
        var middle = sorted.Count / 2;
        return sorted.Count % 2 == 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }

    private static string Key(string value) => value.Trim().ToLowerInvariant();
}
