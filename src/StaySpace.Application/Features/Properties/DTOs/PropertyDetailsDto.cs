using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.DTOs;

public class PropertyDetailsDto
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string OwnerPhone { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public PropertyType PropertyType { get; set; }
    public GenderTarget GenderTarget { get; set; }
    public RentalTarget RentalTarget { get; set; }

    public string Address { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }

    public decimal BaseRent { get; set; }
    public string? CoverImageUrl { get; set; }
    public bool IsVerified { get; set; }
    public bool IsApproved { get; set; }
    public int AvailableSeatCount { get; set; }

    public List<string> Amenities { get; set; } = new();
    public List<string> Images { get; set; } = new();
    public List<RoomDto> Rooms { get; set; } = new();
}

