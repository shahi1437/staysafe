using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.DTOs;

public class CreatePropertyDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public PropertyType PropertyType { get; set; }
    public GenderTarget GenderTarget { get; set; }
    public RentalTarget RentalTarget { get; set; }

    public string Address { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = "Dhaka";

    public decimal BaseRent { get; set; }
    public int TotalFloors { get; set; } = 1;
    public int TotalRooms { get; set; } = 4;
    public List<string> Amenities { get; set; } = new();
    public string? CoverImageUrl { get; set; }
}

