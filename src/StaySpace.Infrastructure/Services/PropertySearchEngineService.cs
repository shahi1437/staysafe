using Microsoft.EntityFrameworkCore;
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
        var query = _context.Properties
            .AsNoTracking()
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted);

        // 1. Text & Location matching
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

        // 2. Facet filters
        if (filter.PropertyType.HasValue)
        {
            query = query.Where(p => p.PropertyType == filter.PropertyType.Value);
        }

        if (filter.GenderTarget.HasValue)
        {
            query = query.Where(p => p.GenderTarget == filter.GenderTarget.Value || p.GenderTarget == GenderTarget.Any);
        }

        if (filter.RentalTarget.HasValue)
        {
            query = query.Where(p => p.RentalTarget == filter.RentalTarget.Value);
        }

        // 3. Price range filtering
        if (filter.MinRent.HasValue)
        {
            query = query.Where(p => p.BaseRent >= filter.MinRent.Value);
        }

        if (filter.MaxRent.HasValue)
        {
            query = query.Where(p => p.BaseRent <= filter.MaxRent.Value);
        }

        // 4. Amenities multi-selection filter
        if (!string.IsNullOrWhiteSpace(filter.Amenities))
        {
            var requiredAmenities = filter.Amenities.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            foreach (var amenity in requiredAmenities)
            {
                query = query.Where(p => p.PropertyAmenities.Any(pa => pa.Amenity.Name.ToLower() == amenity.ToLower()));
            }
        }

        // 5. Total count evaluation (Database aggregation)
        var totalCount = await query.CountAsync(cancellationToken);

        // 6. Sorting
        query = filter.SortBy switch
        {
            "LowestRent" => query.OrderBy(p => (double)p.BaseRent),
            "HighestRent" => query.OrderByDescending(p => (double)p.BaseRent),
            "Newest" => query.OrderByDescending(p => p.CreatedAt),
            "MostAvailable" => query.OrderByDescending(p => p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available)),
            _ => query.OrderByDescending(p => p.CreatedAt)
        };

        // 7. Pagination and optimized SQL projection
        var pageNumber = filter.PageNumber > 0 ? filter.PageNumber : 1;
        var pageSize = filter.PageSize is > 0 and <= 100 ? filter.PageSize : 12;

        var items = await query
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
                BaseRent = p.BaseRent,
                CoverImageUrl = p.CoverImageUrl,
                IsVerified = p.IsVerified,
                AvailableSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(s => s.Status == SeatStatus.Available),
                TotalSeatCount = p.Rooms.SelectMany(r => r.Seats).Count(),
                Amenities = p.PropertyAmenities.Select(pa => pa.Amenity.Name).ToList()
            })
            .ToListAsync(cancellationToken);

        return new PagedResult<PropertySearchResultDto>(items, totalCount, pageNumber, pageSize);
    }
}
