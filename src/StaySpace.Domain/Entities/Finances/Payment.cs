using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;
using StaySpace.Domain.Entities.Identity;

namespace StaySpace.Domain.Entities.Finances;

public class Payment : BaseEntity
{
    public Guid InvoiceId { get; set; }
    public Invoice Invoice { get; set; } = null!;

    public Guid PayerId { get; set; }
    public ApplicationUser Payer { get; set; } = null!;

    public decimal Amount { get; set; }
    public PaymentMethod PaymentMethod { get; set; } = PaymentMethod.DigitalPayment;
    public string TransactionId { get; set; } = string.Empty;
    public string ReceiptNumber { get; set; } = string.Empty;

    public Guid? VerifiedByOwnerId { get; set; }
    public ApplicationUser? VerifiedByOwner { get; set; }

    public DateTime PaidAt { get; set; } = DateTime.UtcNow;
    public string? ReceiptPdfUrl { get; set; }
}

