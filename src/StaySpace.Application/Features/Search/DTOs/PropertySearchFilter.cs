using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Search.DTOs;

public class PropertySearchFilter
{
    public string? Query { get; set; }
    public string? QueryPlace { get; set; } // English place name when Query was typed in Bangla
    public Guid? OwnerId { get; set; }
    public PropertyType? PropertyType { get; set; }
    public RentalTarget? RentalTarget { get; set; }
    public GenderTarget? GenderTarget { get; set; }
    public decimal? MinRent { get; set; }
    public decimal? MaxRent { get; set; }
    public int? MinFlatSizeSqFt { get; set; }
    public int? MaxFlatSizeSqFt { get; set; }
    public int? MinRooms { get; set; }
    public string? Amenities { get; set; } // comma separated
    /// <summary>Only homes whose owner wrote that bachelors are welcome.</summary>
    public bool? BachelorsOk { get; set; }
    public string? City { get; set; }
    public string? Area { get; set; }

    // GPS Nearby Search (SRS FR-1)
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double? RadiusKm { get; set; }
    public bool IncludeRelatedFallback { get; set; } = true;

    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 12;
    public string? SortBy { get; set; } // Nearest, LowestRent, HighestRent, Newest, MostAvailable
}

