using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Bookings;

public class Booking : BaseEntity
{
    public Guid SeekerId { get; set; }
    public ApplicationUser Seeker { get; set; } = null!;

    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid? RoomId { get; set; }
    public Room? Room { get; set; }

    public Guid? SeatId { get; set; }
    public Seat? Seat { get; set; }

    public DateTime MoveInDate { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.Pending;

    public decimal BookingFee { get; set; }
    public bool IsDepositPaid { get; set; } = false;
    public DateTime? DepositPaidAt { get; set; }
    public string? DepositTransactionId { get; set; }

    public decimal MonthlyRent { get; set; }
    public string? Notes { get; set; }

    public RentalAgreement? Agreement { get; set; }
}
