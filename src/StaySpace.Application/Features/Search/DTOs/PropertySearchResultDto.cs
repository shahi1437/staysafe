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
    public decimal BaseRent { get; set; }
    public string? CoverImageUrl { get; set; }
    public int AvailableSeatCount { get; set; }
    public int TotalSeatCount { get; set; }
    public bool IsVerified { get; set; }
    public List<string> Amenities { get; set; } = new();
}

