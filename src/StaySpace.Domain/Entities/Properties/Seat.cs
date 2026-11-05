using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Domain.Entities.Properties;

public class Seat : BaseEntity
{
    public Guid RoomId { get; set; }
    public Room Room { get; set; } = null!;

    public string SeatLabel { get; set; } = string.Empty;
    public decimal SeatRent { get; set; }
    public SeatStatus Status { get; set; } = SeatStatus.Available;

    public Guid? CurrentTenantId { get; set; }
    public ApplicationUser? CurrentTenant { get; set; }
}

