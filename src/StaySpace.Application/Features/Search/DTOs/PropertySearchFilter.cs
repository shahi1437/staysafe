using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Search.DTOs;

public class PropertySearchFilter
{
    public string? Query { get; set; }
    public PropertyType? PropertyType { get; set; }
    public RentalTarget? RentalTarget { get; set; }
    public GenderTarget? GenderTarget { get; set; }
    public decimal? MinRent { get; set; }
    public decimal? MaxRent { get; set; }
    public string? Amenities { get; set; } // comma separated
    public string? City { get; set; }
    public string? Area { get; set; }

    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 12;
    public string? SortBy { get; set; } // LowestRent, HighestRent, Newest, MostAvailable
}

