using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Properties.DTOs;

public class RoomDto
{
    public Guid Id { get; set; }
    public string RoomNumber { get; set; } = string.Empty;
    public int FloorNumber { get; set; }
    public RentalTarget RentalTarget { get; set; }
    public decimal BaseRent { get; set; }
    public int MaxCapacity { get; set; }
    public bool AttachedBath { get; set; }
    public bool Balcony { get; set; }
    public List<SeatDto> Seats { get; set; } = new();
}

