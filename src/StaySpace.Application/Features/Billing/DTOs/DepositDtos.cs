namespace StaySpace.Application.Features.Billing.DTOs;

public class SecurityDepositDto
{
    public Guid Id { get; set; }
    public Guid? BookingId { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public Guid TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;

    public decimal InitialAmount { get; set; }
    public decimal ProposedDeduction { get; set; }
    public decimal RefundedAmount { get; set; }
    public decimal NetPayableRefund => Math.Max(0m, InitialAmount - ProposedDeduction);
    public string Status { get; set; } = "Held";

    public string? DeductionReason { get; set; }
    public List<string> OwnerProofImages { get; set; } = new();

    public bool TenantConfirmed { get; set; }
    public string? DisputeReason { get; set; }
    public List<string> TenantProofImages { get; set; } = new();
    public DateTime? DisputedAt { get; set; }

    public decimal? AdminAwardedRefund { get; set; }
    public string? AdminDecisionNote { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateDepositRecordDto
{
    public Guid PropertyId { get; set; }
    public Guid? TenantId { get; set; }
    public decimal InitialAmount { get; set; }
}

public class ProposeDepositDeductionDto
{
    public decimal DeductionAmount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public List<string> ProofImages { get; set; } = new();
}

public class OpenDepositDisputeDto
{
    public string Reason { get; set; } = string.Empty;
    public List<string> ProofImages { get; set; } = new();
}

public class ResolveDepositDisputeDto
{
    public decimal AwardedRefundAmount { get; set; }
    public string DecisionNote { get; set; } = string.Empty;
}
