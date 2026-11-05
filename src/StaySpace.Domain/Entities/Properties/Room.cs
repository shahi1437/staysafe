using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;

namespace StaySpace.Domain.Entities.Properties;

public class Room : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid? BuildingId { get; set; }
    public Building? Building { get; set; }

    public string RoomNumber { get; set; } = string.Empty;
    public int FloorNumber { get; set; } = 1;
    public RentalTarget RentalTarget { get; set; } = RentalTarget.PerSeat;

    public decimal BaseRent { get; set; }
    public int MaxCapacity { get; set; } = 1;
    public bool AttachedBath { get; set; } = false;
    public bool Balcony { get; set; } = false;

    public ICollection<Seat> Seats { get; set; } = new List<Seat>();
}

