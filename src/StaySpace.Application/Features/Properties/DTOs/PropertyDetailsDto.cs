using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.DTOs;

public class PropertyDetailsDto
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string OwnerPhone { get; set; } = string.Empty;
    public string OwnerEmail { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public PropertyType PropertyType { get; set; }
    public GenderTarget GenderTarget { get; set; }
    public RentalTarget RentalTarget { get; set; }

    public string Address { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string? HouseHoldingNumber { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    /// <summary>The owner placed no pin: the point is the middle of the area or district.</summary>
    public bool IsApproximateLocation { get; set; }

    public int? FlatSizeSqFt { get; set; }
    public int RoomCount { get; set; }
    public decimal BaseRent { get; set; }
    public decimal GasBill { get; set; }
    public decimal WaterBill { get; set; }
    public string? TermsAndConditions { get; set; }

    public string? CoverImageUrl { get; set; }
    public bool IsVerified { get; set; }
    public bool IsPoliceVerified { get; set; }
    public DateTime? PoliceVerifiedAt { get; set; }
    public DateTime? PoliceVerificationExpiresAt { get; set; }
    public bool IsApproved { get; set; }
    public bool IsActive { get; set; }
    public DateTime? LastConfirmedAt { get; set; }
    public string? VideoUrl { get; set; }
    public bool IsBoosted { get; set; }
    public double AverageRating { get; set; }
    public int ReviewCount { get; set; }
    public int AvailableSeatCount { get; set; }

    public List<string> Amenities { get; set; } = new();
    public List<string> Images { get; set; } = new();
    public List<RoomDto> Rooms { get; set; } = new();
}
