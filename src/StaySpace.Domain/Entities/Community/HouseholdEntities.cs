using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Community;

/// <summary>A tenant says "I sent the rent by bKash, here is the TrxID". It counts only after the owner confirms it.</summary>
public class ManualPayment : BaseEntity
{
    public Guid InvoiceId { get; set; }
    public Guid TenantId { get; set; }
    public Guid OwnerId { get; set; }
    // Channel: bKash | Nagad | Rocket | Bank
    public string Channel { get; set; } = "bKash";
    public string TrxId { get; set; } = string.Empty;
    public string SenderPhone { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    // Status: Pending | Confirmed | Rejected
    public string Status { get; set; } = "Pending";
    public string? RejectReason { get; set; }
    public DateTime? DecidedAt { get; set; }
}

public class ListingReport : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid ReporterId { get; set; }
    // Reason: Fake | Broker | WrongPrice | AlreadyRented | AskedAdvance | Other
    public string Reason { get; set; } = "Other";
    public string Details { get; set; } = string.Empty;
    // Status: Open | Closed
    public string Status { get; set; } = "Open";
}

/// <summary>An owner wants to connect a tenancy record to somebody's account. Nothing is connected until that person agrees.</summary>
public class TenancyInvite : BaseEntity
{
    public Guid HistoryId { get; set; }
    public Guid TenantUserId { get; set; }
    public Guid OwnerId { get; set; }
    // Status: Pending | Accepted | Declined
    public string Status { get; set; } = "Pending";
}

public class Mess : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public Guid ManagerUserId { get; set; }
    public string JoinCode { get; set; } = string.Empty;
    /// <summary>From this hour in Dhaka only the manager changes today's meals.</summary>
    public int? MealCutoffHour { get; set; }
}

public class MessMember : BaseEntity
{
    public Guid MessId { get; set; }
    // Null for somebody the manager added by name, without an account.
    public Guid? UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class MessMeal : BaseEntity
{
    public Guid MessId { get; set; }
    public Guid MemberId { get; set; }
    // "2026-12-17". A calendar day in Bangladesh has no time and no time zone, so it is stored as text.
    public string Day { get; set; } = string.Empty;
    public decimal Meals { get; set; }
}

public class MessEntry : BaseEntity
{
    public Guid MessId { get; set; }
    // Who paid. Null means it was paid from the money members gave to the manager.
    public Guid? MemberId { get; set; }
    public string Day { get; set; } = string.Empty;
    // Kind: Bazar (shared by meals) | Shared (split equally) | Deposit (money given to the manager)
    public string Kind { get; set; } = "Bazar";
    public decimal Amount { get; set; }
    public string Note { get; set; } = string.Empty;
    public Guid AddedByUserId { get; set; }
}
