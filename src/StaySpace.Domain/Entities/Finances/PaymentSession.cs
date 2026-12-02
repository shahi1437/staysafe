using StaySpace.Domain.Common;
using StaySpace.Domain.Enums;

namespace StaySpace.Domain.Entities.Finances;

public class PaymentSession : BaseEntity
{
    public string OrderId { get; set; } = string.Empty;
    public string SessionToken { get; set; } = string.Empty;
    public Guid PayerId { get; set; }

    // Purpose: RentInvoice | BookingDeposit | AdBoost
    public string Purpose { get; set; } = string.Empty;
    public Guid ReferenceId { get; set; }

    public decimal ExpectedAmount { get; set; }
    public string Currency { get; set; } = "BDT";
    public PaymentMethod GatewayProvider { get; set; }

    // Status: Pending | Succeeded | Failed | Cancelled | Expired
    public string Status { get; set; } = "Pending";
    public string? GatewayTransactionId { get; set; }
    public string? ReceiptNumber { get; set; }
    public string? FailureReason { get; set; }

    public DateTime ExpiresAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
