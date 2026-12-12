using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Finances;

public class SecurityDepositRecord : BaseEntity
{
    public Guid? BookingId { get; set; }
    public Guid PropertyId { get; set; }
    public Guid TenantId { get; set; }
    public Guid OwnerId { get; set; }

    public decimal InitialAmount { get; set; }
    public decimal ProposedDeduction { get; set; }
    public decimal RefundedAmount { get; set; }

    // Status: Held | DeductionProposed | Disputed | Refunded | ResolvedByAdmin
    public string Status { get; set; } = "Held";

    public string? DeductionReason { get; set; }
    public string? OwnerProofImagesCsv { get; set; }

    public bool TenantConfirmed { get; set; } = false;
    public string? DisputeReason { get; set; }
    public string? TenantProofImagesCsv { get; set; }
    public DateTime? DisputedAt { get; set; }

    public Guid? ResolvedByAdminId { get; set; }
    public decimal? AdminAwardedRefund { get; set; }
    public string? AdminDecisionNote { get; set; }
    public DateTime? ResolvedAt { get; set; }
}
