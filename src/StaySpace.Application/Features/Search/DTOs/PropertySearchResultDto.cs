using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Search.DTOs;

public class PropertySearchResultDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public PropertyType PropertyType { get; set; }
    public GenderTarget GenderTarget { get; set; }
    public RentalTarget RentalTarget { get; set; }
    public int? FlatSizeSqFt { get; set; }
    public int RoomCount { get; set; }
    public decimal BaseRent { get; set; }
    public string? CoverImageUrl { get; set; }
    public int AvailableSeatCount { get; set; }
    public int TotalSeatCount { get; set; }
    public bool IsVerified { get; set; }
    public bool IsPoliceVerified { get; set; }
    public DateTime? PoliceVerifiedAt { get; set; }
    public DateTime? PoliceVerificationExpiresAt { get; set; }
    public bool IsBoosted { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    /// <summary>The owner placed no pin: the point is the middle of the area or district.</summary>
    public bool IsApproximateLocation { get; set; }
    public double? DistanceKm { get; set; }
    public double AverageRating { get; set; }
    public int ReviewCount { get; set; }
    public List<string> Amenities { get; set; } = new();
}
