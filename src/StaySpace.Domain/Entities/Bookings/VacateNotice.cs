using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Bookings;

public class VacateNotice : BaseEntity
{
    public Guid TenantId { get; set; }
    public ApplicationUser Tenant { get; set; } = null!;

    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public Guid? RoomId { get; set; }
    public Guid? SeatId { get; set; }
    public string? RoomNumber { get; set; }
    public string? SeatLabel { get; set; }
    public decimal MonthlyRent { get; set; }

    public Guid? BookingId { get; set; }
    public Guid? OccupancyHistoryId { get; set; }

    public DateTime RequestedMoveOutDate { get; set; }
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;

    // Reason: JobTransfer | StudyCompleted | Upgrading | Relocation | Financial | Other
    public string Reason { get; set; } = "Relocation";
    public string? Comments { get; set; }
    public string? ForwardingPhone { get; set; }
    public bool IsEarlyLeaveException { get; set; } = false;

    // Status: PendingReview | Acknowledged | AdListed | Completed | Withdrawn
    public string Status { get; set; } = "PendingReview";
    public DateTime? OwnerAcknowledgedAt { get; set; }
    public string? OwnerNote { get; set; }

    public Guid? ReviewedByAdminId { get; set; }
    public string? AdminNote { get; set; }
    public Guid? LinkedAdvertisementId { get; set; }
    public DateTime? AdPublishedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
