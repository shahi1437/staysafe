using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Finances;

public class Invoice : BaseEntity
{
    public Guid TenantId { get; set; }
    public ApplicationUser Tenant { get; set; } = null!;

    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public int Month { get; set; }
    public int Year { get; set; }

    public decimal RentAmount { get; set; }
    public decimal UtilityAmount { get; set; }
    public decimal PreviousDue { get; set; }
    public decimal TotalAmount { get; set; }

    /// <summary>
    /// What this bill itself asks for. Older unpaid bills also carried the dues of earlier bills in TotalAmount,
    /// although those earlier bills stay payable on their own, so the same debt was counted twice.
    /// </summary>
    public decimal OwnAmount => Status == InvoiceStatus.Paid ? TotalAmount : TotalAmount - PreviousDue;

    /// <summary>Takes the double-counted dues out of an old bill just before it is paid.</summary>
    public void DropCarriedDue()
    {
        if (Status == InvoiceStatus.Paid) return;
        TotalAmount -= PreviousDue;
        PreviousDue = 0m;
    }

    public InvoiceStatus Status { get; set; } = InvoiceStatus.Pending;
    public DateTime DueDate { get; set; }
    public DateTime? PaidAt { get; set; }
    public PaymentMethod? PaymentMethod { get; set; }

    public ICollection<InvoiceItem> Items { get; set; } = new List<InvoiceItem>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}

