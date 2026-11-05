using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Identity;

public class OwnerKycDocument : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string BusinessName { get; set; } = string.Empty;
    public string NidNumber { get; set; } = string.Empty;
    public string? NidFrontImageUrl { get; set; }
    public string? NidBackImageUrl { get; set; }
    public string? TradeLicenseUrl { get; set; }
    public string VerificationStatus { get; set; } = "Pending"; // Pending, Verified, Rejected
    public string? RejectionReason { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public Guid? VerifiedByAdminId { get; set; }
}

