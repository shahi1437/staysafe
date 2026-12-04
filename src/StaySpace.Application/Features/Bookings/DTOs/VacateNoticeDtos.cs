namespace StaySpace.Application.Features.Bookings.DTOs;

public class VacateNoticeDto
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;

    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string PropertyCity { get; set; } = string.Empty;

    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string OwnerPhone { get; set; } = string.Empty;

    public Guid? RoomId { get; set; }
    public Guid? SeatId { get; set; }
    public string? RoomNumber { get; set; }
    public string? SeatLabel { get; set; }
    public decimal MonthlyRent { get; set; }

    public DateTime RequestedMoveOutDate { get; set; }
    public DateTime SubmittedAt { get; set; }
    public int DaysUntilMoveOut { get; set; }
    public bool IsOneMonthCompliant { get; set; }
    public bool IsEarlyLeaveException { get; set; }

    public string Reason { get; set; } = "Relocation";
    public string? Comments { get; set; }
    public string? ForwardingPhone { get; set; }

    public string Status { get; set; } = "PendingReview";
    public DateTime? OwnerAcknowledgedAt { get; set; }
    public string? OwnerNote { get; set; }
    public string? AdminNote { get; set; }
    public Guid? LinkedAdvertisementId { get; set; }
    public DateTime? AdPublishedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}

public class VacateEligibilityDto
{
    public bool HasActiveTenancy { get; set; }
    public bool HasOpenNotice { get; set; }
    public Guid? PropertyId { get; set; }
    public string? PropertyTitle { get; set; }
    public string? PropertyArea { get; set; }
    public string? RoomNumber { get; set; }
    public string? SeatLabel { get; set; }
    public decimal MonthlyRent { get; set; }
    public DateTime MinimumStandardDate { get; set; }
    public VacateNoticeDto? ActiveNotice { get; set; }
    public List<VacateNoticeDto> History { get; set; } = new();
}

public class CreateVacateNoticeDto
{
    public DateTime RequestedMoveOutDate { get; set; }
    public string Reason { get; set; } = "Relocation";
    public string? Comments { get; set; }
    public string? ForwardingPhone { get; set; }
    public bool IsEarlyLeaveException { get; set; } = false;
}

public class AcknowledgeVacateNoticeDto
{
    public string? OwnerNote { get; set; }
}

public class PublishVacateAdDto
{
    public string? Title { get; set; }
    public string? Description { get; set; }
    public decimal? MonthlyRent { get; set; }
    public decimal? GasBill { get; set; }
    public decimal? WaterBill { get; set; }
    public decimal? SecurityDeposit { get; set; }
    public string? TermsAndConditions { get; set; }
    public int DurationDays { get; set; } = 30;
    public string? AdminNote { get; set; }
}
