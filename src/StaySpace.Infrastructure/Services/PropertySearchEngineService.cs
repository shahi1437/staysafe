using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Search.DTOs;
using StaySpace.Application.Features.Search.Services;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PropertySearchEngineService : ISearchEngineService
{
    private readonly StaySpaceDbContext _context;

    public PropertySearchEngineService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<PagedResult<PropertySearchResultDto>> ExecuteSearchAsync(PropertySearchFilter filter, CancellationToken cancellationToken = default)
    {
        var sw = Stopwatch.StartNew();
        var now = DateTime.UtcNow;

        var query = _context.Properties
            .AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted);

        if (!string.IsNullOrWhiteSpace(filter.Query))
        {
            var search = filter.Query.Trim().ToLower();
            query = query.Where(p =>
                p.Title.ToLower().Contains(search) ||
                p.Area.ToLower().Contains(search) ||
                p.City.ToLower().Contains(search) ||
                p.Address.ToLower().Contains(search));
        }

        if (!string.IsNullOrWhiteSpace(filter.City))
        {
            var city = filter.City.Trim().ToLower();
            query = query.Where(p => p.City.ToLower().Contains(city));
        }

        if (!string.IsNullOrWhiteSpace(filter.Area))
        {
            var area = filter.Area.Trim().ToLower();
            query = query.Where(p => p.Area.ToLower().Contains(area));
        }

        if (filter.PropertyType.HasValue)
            query = query.Where(p => p.PropertyType == filter.PropertyType.Value);

        if (filter.GenderTarget.HasValue)
            query = query.Where(p => p.GenderTarget == filter.GenderTarget.Value || p.GenderTarget == GenderTarget.Any);

        if (filter.WomenSoloSafeOnly)
        {
            query = query.Where(p =>
                (p.GenderTarget == GenderTarget.Female || p.GenderTarget == GenderTarget.Family) &&
                _context.PropertySafetyProfiles.Any(sp =>
                    sp.PropertyId == p.Id &&
                    !sp.IsDeleted &&
                    sp.IsAdminVerified &&
                    sp.SafetyScore >= 50));
        }

        if (filter.RentalTarget.HasValue)
            query = query.Where(p => p.RentalTarget == filter.RentalTarget.Value);

        if (filter.MinRent.HasValue)
            query = query.Where(p => p.BaseRent >= filter.MinRent.Value);

        if (filter.MaxRent.HasValue)
            query = query.Where(p => p.BaseRent <= filter.MaxRent.Value);

        if (filter.MinFlatSizeSqFt.HasValue)
            query = query.Where(p => p.FlatSizeSqFt.HasValue && p.FlatSizeSqFt.Value >= filter.MinFlatSizeSqFt.Value);

        if (filter.MaxFlatSizeSqFt.HasValue)
            query = query.Where(p => p.FlatSizeSqFt.HasValue && p.FlatSizeSqFt.Value <= filter.MaxFlatSizeSqFt.Value);

        if (filter.MinRooms.HasValue)
            query = query.Where(p => (p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count) >= filter.MinRooms.Value);

        if (!string.IsNullOrWhiteSpace(filter.Amenities))
        {
            var requiredAmenities = filter.Amenities.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            foreach (var amenity in requiredAmenities)
            {
                query = query.Where(p => p.PropertyAmenities.Any(pa => pa.Amenity.Name.ToLower() == amenity.ToLower()));
            }
        }

        var boostedPropertyIds = await _context.Advertisements
            .AsNoTracking()
            .Where(a => !a.IsDeleted &&
                        a.Status == "Active" &&
                        a.IsApprovedByAdmin &&
                        a.IsBoosted &&
                        a.EndDate >= now &&
                        (!a.BoostExpiresAt.HasValue || a.BoostExpiresAt >= now))
            .Select(a => a.PropertyId)
            .Distinct()
            .ToListAsync(cancellationToken);

        var ratingMap = await _context.PropertyReviews
            .AsNoTracking()
            .Where(r => !r.IsDeleted)
            .GroupBy(r => r.PropertyId)
            .Select(g => new { PropertyId = g.Key, Avg = g.Average(x => (double)x.Rating), Count = g.Count() })
            .ToDictionaryAsync(x => x.PropertyId, cancellationToken);

        // Single batch lookup of safety profiles (zero N+1 queries).
        // Gracefully degrades if the additive PropertySafetyProfiles migration has not yet been applied to an existing DB.
        var safetyMap = new Dictionary<Guid, (int SafetyScore, bool IsAdminVerified, DateTime? VerifiedAt)>();
        try
        {
            var safetyRows = await _context.PropertySafetyProfiles
                .AsNoTracking()
                .Where(sp => !sp.IsDeleted)
                .Select(sp => new { sp.PropertyId, sp.SafetyScore, sp.IsAdminVerified, sp.VerifiedAt })
                .ToListAsync(cancellationToken);

            foreach (var row in safetyRows)
            {
                safetyMap[row.PropertyId] = (row.SafetyScore, row.IsAdminVerified, row.VerifiedAt);
            }
        }
        catch (PostgresException pgEx) when (pgEx.SqlState == "42P01" && filter.WomenSoloSafeOnly != true)
        {
            // Table not yet created on target PostgreSQL DB; keep baseline property search functional.
        }

        var pageNumber = filter.PageNumber > 0 ? filter.PageNumber : 1;
        var pageSize = filter.PageSize is > 0 and <= 100 ? filter.PageSize : 12;

        List<PropertySearchResultDto> items;
        int totalCount;

        if (filter.Latitude.HasValue && filter.Longitude.HasValue)
        {
            // GPS Nearby Property Search with Haversine distance filter (SRS FR-1)
            var radiusKm = filter.RadiusKm is > 0 and <= 500 ? filter.RadiusKm.Value : 15.0;
            var candidates = await query
                .Where(p => p.Latitude.HasValue && p.Longitude.HasValue)
                .Select(p => new PropertySearchResultDto
                {
                    Id = p.Id,
                    Title = p.Title,
                    Area = p.Area,
                    City = p.City,
                    Address = p.Address,
                    PropertyType = p.PropertyType,
                    GenderTarget = p.GenderTarget,
                    RentalTarget = p.RentalTarget,
                    FlatSizeSqFt = p.FlatSizeSqFt,
                    RoomCount = p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count,
                    BaseRent = p.BaseRent,
                    CoverImageUrl = p.CoverImageUrl,
                    IsVerified = p.IsVerified,
                    IsBoosted = boostedPropertyIds.Contains(p.Id),
                    Latitude = p.Latitude,
                    Longitude = p.Longitude,
                    AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
                    TotalSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(),
                    Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList()
                })
                .ToListAsync(cancellationToken);

            foreach (var c in candidates)
            {
                c.DistanceKm = Math.Round(EngagementService.HaversineKm(filter.Latitude.Value, filter.Longitude.Value, c.Latitude!.Value, c.Longitude!.Value), 2);
                if (ratingMap.TryGetValue(c.Id, out var rInfo))
                {
                    c.AverageRating = Math.Round(rInfo.Avg, 1);
                    c.ReviewCount = rInfo.Count;
                }
                if (safetyMap.TryGetValue(c.Id, out var sInfo))
                {
                    c.SafetyScore = sInfo.SafetyScore;
                    c.IsSafetyVerified = sInfo.IsAdminVerified;
                    c.SafetyVerifiedAt = sInfo.VerifiedAt;
                }
            }

            var withinRadius = candidates.Where(c => c.DistanceKm <= radiusKm);
            IEnumerable<PropertySearchResultDto> ordered = filter.SortBy switch
            {
                "LowestRent" => withinRadius.OrderBy(c => c.BaseRent),
                "HighestRent" => withinRadius.OrderByDescending(c => c.BaseRent),
                "MostAvailable" => withinRadius.OrderByDescending(c => c.AvailableSeatCount),
                _ => withinRadius.OrderByDescending(c => c.IsBoosted).ThenBy(c => c.DistanceKm)
            };

            var nearbyList = ordered.ToList();
            totalCount = nearbyList.Count;
            items = nearbyList.Skip((pageNumber - 1) * pageSize).Take(pageSize).ToList();
        }
        else
        {
            totalCount = await query.CountAsync(cancellationToken);

            query = filter.SortBy switch
            {
                "LowestRent" => query.OrderByDescending(p => boostedPropertyIds.Contains(p.Id)).ThenBy(p => (double)p.BaseRent),
                "HighestRent" => query.OrderByDescending(p => boostedPropertyIds.Contains(p.Id)).ThenByDescending(p => (double)p.BaseRent),
                "MostAvailable" => query.OrderByDescending(p => boostedPropertyIds.Contains(p.Id)).ThenByDescending(p => p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available)),
                _ => query.OrderByDescending(p => boostedPropertyIds.Contains(p.Id)).ThenByDescending(p => p.CreatedAt)
            };

            items = await query
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .Select(p => new PropertySearchResultDto
                {
                    Id = p.Id,
                    Title = p.Title,
                    Area = p.Area,
                    City = p.City,
                    Address = p.Address,
                    PropertyType = p.PropertyType,
                    GenderTarget = p.GenderTarget,
                    RentalTarget = p.RentalTarget,
                    FlatSizeSqFt = p.FlatSizeSqFt,
                    RoomCount = p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count,
                    BaseRent = p.BaseRent,
                    CoverImageUrl = p.CoverImageUrl,
                    IsVerified = p.IsVerified,
                    IsBoosted = boostedPropertyIds.Contains(p.Id),
                    Latitude = p.Latitude,
                    Longitude = p.Longitude,
                    AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
                    TotalSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(),
                    Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList()
                })
                .ToListAsync(cancellationToken);

            foreach (var item in items)
            {
                if (ratingMap.TryGetValue(item.Id, out var rInfo))
                {
                    item.AverageRating = Math.Round(rInfo.Avg, 1);
                    item.ReviewCount = rInfo.Count;
                }
                if (safetyMap.TryGetValue(item.Id, out var sInfo))
                {
                    item.SafetyScore = sInfo.SafetyScore;
                    item.IsSafetyVerified = sInfo.IsAdminVerified;
                    item.SafetyVerifiedAt = sInfo.VerifiedAt;
                }
            }
        }

        var result = new PagedResult<PropertySearchResultDto>(items, totalCount, pageNumber, pageSize);

        // Related Property Fallback if zero exact matches (SRS FR-2)
        if (items.Count == 0 && filter.IncludeRelatedFallback)
        {
            var fallbackQuery = _context.Properties
                .AsNoTracking()
                .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted);

            IQueryable<Domain.Entities.Properties.Property>? scoped = null;
            if (!string.IsNullOrWhiteSpace(filter.City))
            {
                var c = filter.City.Trim().ToLower();
                scoped = fallbackQuery.Where(p => p.City.ToLower().Contains(c));
            }
            else if (filter.PropertyType.HasValue)
            {
                scoped = fallbackQuery.Where(p => p.PropertyType == filter.PropertyType.Value);
            }

            List<PropertySearchResultDto> fallbackItems = new();
            if (scoped != null)
            {
                fallbackItems = await ProjectSearchQuery(scoped, boostedPropertyIds)
                    .OrderByDescending(x => x.IsBoosted)
                    .ThenBy(x => (double)x.BaseRent)
                    .Take(6)
                    .ToListAsync(cancellationToken);
            }

            if (fallbackItems.Count == 0)
            {
                fallbackItems = await ProjectSearchQuery(fallbackQuery, boostedPropertyIds)
                    .OrderByDescending(x => x.IsBoosted)
                    .ThenBy(x => (double)x.BaseRent)
                    .Take(6)
                    .ToListAsync(cancellationToken);
            }

            foreach (var fb in fallbackItems)
            {
                if (ratingMap.TryGetValue(fb.Id, out var rInfo))
                {
                    fb.AverageRating = Math.Round(rInfo.Avg, 1);
                    fb.ReviewCount = rInfo.Count;
                }
                if (safetyMap.TryGetValue(fb.Id, out var sInfo))
                {
                    fb.SafetyScore = sInfo.SafetyScore;
                    fb.IsSafetyVerified = sInfo.IsAdminVerified;
                    fb.SafetyVerifiedAt = sInfo.VerifiedAt;
                }
            }

            result.RelatedSuggestions = fallbackItems;
            result.IsRelatedFallback = fallbackItems.Count > 0;
        }

        sw.Stop();
        result.QueryElapsedMs = sw.ElapsedMilliseconds;
        return result;
    }

    private static IQueryable<PropertySearchResultDto> ProjectSearchQuery(
        IQueryable<Domain.Entities.Properties.Property> query,
        List<Guid> boostedPropertyIds)
    {
        return query.Select(p => new PropertySearchResultDto
        {
            Id = p.Id,
            Title = p.Title,
            Area = p.Area,
            City = p.City,
            Address = p.Address,
            PropertyType = p.PropertyType,
            GenderTarget = p.GenderTarget,
            RentalTarget = p.RentalTarget,
            FlatSizeSqFt = p.FlatSizeSqFt,
            RoomCount = p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count,
            BaseRent = p.BaseRent,
            CoverImageUrl = p.CoverImageUrl,
            IsVerified = p.IsVerified,
            IsBoosted = boostedPropertyIds.Contains(p.Id),
            Latitude = p.Latitude,
            Longitude = p.Longitude,
            AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
            TotalSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(),
            Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList()
        });
    }
}
