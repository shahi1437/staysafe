using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.DTOs;

public class CreatePropertyDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? VideoUrl { get; set; }
    public PropertyType PropertyType { get; set; }
    public GenderTarget GenderTarget { get; set; }
    public RentalTarget RentalTarget { get; set; }

    public string Address { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = "Dhaka";
    public string? HouseHoldingNumber { get; set; }
    /// <summary>Where the owner put the pin. Left out when the owner did not touch the map.</summary>
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }

    public int? FlatSizeSqFt { get; set; }
    public decimal BaseRent { get; set; }
    public decimal GasBill { get; set; }
    public decimal WaterBill { get; set; }
    public string? TermsAndConditions { get; set; }

    public int TotalFloors { get; set; } = 1;
    public int TotalRooms { get; set; } = 4;
    public List<string> Amenities { get; set; } = new();
    public string? CoverImageUrl { get; set; }
    public List<string> ImageUrls { get; set; } = new();
}
