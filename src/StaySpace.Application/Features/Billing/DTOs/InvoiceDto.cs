using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Billing.DTOs;

public class InvoiceDto
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantPhone { get; set; } = string.Empty;

    public string PropertyTitle { get; set; } = string.Empty;
    public string RoomSeatInfo { get; set; } = string.Empty;

    public int Month { get; set; }
    public int Year { get; set; }
    public string MonthName => new DateTime(Year, Month, 1).ToString("MMMM yyyy");

    public decimal RentAmount { get; set; }
    public decimal UtilityAmount { get; set; }
    public decimal PreviousDue { get; set; }
    public decimal TotalAmount { get; set; }
    /// <summary>Total minus what was already paid on this bill.</summary>
    public decimal RemainingAmount { get; set; }

    public InvoiceStatus Status { get; set; }
    public DateTime DueDate { get; set; }
    public DateTime? PaidAt { get; set; }
    public PaymentMethod? PaymentMethod { get; set; }
}

public class RentCycleAlertStatusDto
{
    public bool HasActiveTenancy { get; set; }
    public int CycleMonth { get; set; }
    public int CycleYear { get; set; }
    public string CycleLabel { get; set; } = string.Empty;
    public int LocalDayOfMonth { get; set; }
    public bool IsInDueWindow { get; set; }
    public bool IsOverdueWindow { get; set; }
    public bool IsSimulatedDemoAlert { get; set; }
    public int DaysRemainingInWindow { get; set; }
    public decimal TotalDueAmount { get; set; }
    public Guid? CurrentInvoiceId { get; set; }
    public string? PropertyTitle { get; set; }
    public DateTime? DueDate { get; set; }
}

public class RentReminderRunResultDto
{
    public int InvoicesGenerated { get; set; }
    public int NotificationsSent { get; set; }
    public int MarkedOverdue { get; set; }
    public string CycleLabel { get; set; } = string.Empty;
    public bool SimulatedWindow { get; set; }
}

