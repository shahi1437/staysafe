using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Domain.Entities.Properties;

public class Property : BaseEntity
{
    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public PropertyType PropertyType { get; set; } = PropertyType.Hostel;
    public GenderTarget GenderTarget { get; set; } = GenderTarget.Male;
    public RentalTarget RentalTarget { get; set; } = RentalTarget.PerSeat;

    public string Address { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = "Dhaka";
    public string? HouseHoldingNumber { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }

    public int? FlatSizeSqFt { get; set; }
    public int RoomCount { get; set; } = 1;
    public decimal BaseRent { get; set; }
    public decimal GasBill { get; set; }
    public decimal WaterBill { get; set; }
    public string? TermsAndConditions { get; set; }
    public string? CoverImageUrl { get; set; }
    /// <summary>A short film of the home on YouTube, Facebook or Google Drive.</summary>
    public string? VideoUrl { get; set; }

    public bool IsApproved { get; set; } = false;
    public bool IsActive { get; set; } = true;
    /// <summary>When the owner last said that the home is still free.</summary>
    public DateTime? LastConfirmedAt { get; set; }
    public bool IsVerified { get; set; } = false;
    public bool IsPoliceVerified { get; set; } = false;
    public DateTime? PoliceVerifiedAt { get; set; }
    public DateTime? PoliceVerificationExpiresAt { get; set; }

    // Hierarchy navigation
    public ICollection<Building> Buildings { get; set; } = new List<Building>();
    public ICollection<Room> Rooms { get; set; } = new List<Room>();
    public ICollection<PropertyAmenity> PropertyAmenities { get; set; } = new List<PropertyAmenity>();
    public ICollection<PropertyImage> Images { get; set; } = new List<PropertyImage>();
}
