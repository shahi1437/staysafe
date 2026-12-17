namespace StaySpace.Application.Features.Household.DTOs;

public class SubmitManualPaymentDto
{
    public Guid InvoiceId { get; set; }
    public string Channel { get; set; } = "bKash";
    public string TrxId { get; set; } = string.Empty;
    public string SenderPhone { get; set; } = string.Empty;
    public decimal Amount { get; set; }
}

public class RejectManualPaymentDto
{
    public string Reason { get; set; } = string.Empty;
}

public class ManualPaymentDto
{
    public Guid Id { get; set; }
    public Guid InvoiceId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string PropertyTitle { get; set; } = string.Empty;
    public int Month { get; set; }
    public int Year { get; set; }
    public string Channel { get; set; } = string.Empty;
    public string TrxId { get; set; } = string.Empty;
    public string SenderPhone { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? RejectReason { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ManualPaymentInfoDto
{
    public string OwnerName { get; set; } = string.Empty;
    public string OwnerPhone { get; set; } = string.Empty;
    public decimal Remaining { get; set; }
    public List<ManualPaymentDto> Payments { get; set; } = new();
}

public class ReportListingDto
{
    public Guid PropertyId { get; set; }
    public string Reason { get; set; } = "Other";
    public string? Details { get; set; }
}

public class ListingReportSummaryDto
{
    public Guid PropertyId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public bool IsApproved { get; set; }
    public int Count { get; set; }
    public DateTime LatestAt { get; set; }
    public List<string> Reasons { get; set; } = new();
    public List<string> Details { get; set; } = new();
}

public class TenancyInviteDto
{
    public Guid Id { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyAddress { get; set; } = string.Empty;
    public decimal MonthlyRent { get; set; }
    public DateTime MoveInDate { get; set; }
}

public class CreateMessDto { public string Name { get; set; } = string.Empty; }
public class JoinMessDto { public string Code { get; set; } = string.Empty; }
public class AddMessMemberDto { public string Name { get; set; } = string.Empty; }

public class SetMessMealDto
{
    public Guid MemberId { get; set; }
    public string Day { get; set; } = string.Empty;
    public decimal Meals { get; set; }
}

public class AddMessEntryDto
{
    public Guid? MemberId { get; set; }
    public string Day { get; set; } = string.Empty;
    public string Kind { get; set; } = "Bazar";
    public decimal Amount { get; set; }
    public string? Note { get; set; }
}

public class MessListItemDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsManager { get; set; }
    public int MemberCount { get; set; }
}

public class MessMonthDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Month { get; set; } = string.Empty;
    public bool IsManager { get; set; }
    // Only the manager sees the code that lets people in.
    public string? JoinCode { get; set; }
    public Guid? MyMemberId { get; set; }
    public decimal TotalMeals { get; set; }
    public decimal BazarTotal { get; set; }
    public decimal SharedTotal { get; set; }
    public decimal DepositTotal { get; set; }
    public decimal MealRate { get; set; }
    /// <summary>What should still be in the manager's hand: deposits minus what was paid from them.</summary>
    public decimal CashInHand { get; set; }
    public List<MessMemberMonthDto> Members { get; set; } = new();
    public List<MessMealDto> Meals { get; set; } = new();
    public List<MessEntryDto> Entries { get; set; } = new();
    public List<MessDutyDto> Duties { get; set; } = new();
    public int? MealCutoffHour { get; set; }
}

public class MessMemberMonthDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public bool HasAccount { get; set; }
    public decimal Meals { get; set; }
    public decimal MealCost { get; set; }
    public decimal SharedCost { get; set; }
    public decimal Paid { get; set; }
    /// <summary>Above zero: gets money back. Below zero: still has to pay.</summary>
    public decimal Balance { get; set; }
}

public class MessMealDto
{
    public Guid MemberId { get; set; }
    public string Day { get; set; } = string.Empty;
    public decimal Meals { get; set; }
}

public class MessEntryDto
{
    public Guid Id { get; set; }
    public Guid? MemberId { get; set; }
    public string Day { get; set; } = string.Empty;
    public string Kind { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Note { get; set; } = string.Empty;
    public bool CanDelete { get; set; }
}
