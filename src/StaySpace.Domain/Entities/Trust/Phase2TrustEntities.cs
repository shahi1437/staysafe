using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Trust;

public class AgreementVersion : BaseEntity
{
    public Guid RentalAgreementId { get; set; }
    public RentalAgreement RentalAgreement { get; set; } = null!;

    public int VersionNumber { get; set; } = 1;
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string? TermsAndConditions { get; set; }
    public string? OwnerResponsibilities { get; set; }
    public string? TenantResponsibilities { get; set; }
    public string DocumentHash { get; set; } = string.Empty;
    public Guid ChangedByUserId { get; set; }
    public string ChangeSummary { get; set; } = "Initial version";
}

public class AgreementOtpChallenge : BaseEntity
{
    public Guid RentalAgreementId { get; set; }
    public RentalAgreement RentalAgreement { get; set; } = null!;

    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string SignerRole { get; set; } = "Tenant"; // Owner | Tenant
    public int DocumentVersionNumber { get; set; } = 1;
    public string DocumentHash { get; set; } = string.Empty;

    // Strictly SHA-256 hash — raw OTP is NEVER persisted
    public string OtpHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public int AttemptCount { get; set; } = 0;
    public int MaxAttempts { get; set; } = 5;
    public bool IsUsed { get; set; } = false;
    public DateTime? UsedAt { get; set; }

    public string DeliveryStatus { get; set; } = "NotConfigured"; // Sent | NotConfigured | Failed | DevTestOnly
    public string? DeliveryDetail { get; set; }
    public string? RequestedIp { get; set; }
}

public class PropertyPoliceVerification : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid SubmittedByOwnerId { get; set; }
    public ApplicationUser SubmittedByOwner { get; set; } = null!;

    // PendingReview, Verified, Rejected, Revoked
    public string Status { get; set; } = "PendingReview";
    public string? SubmissionNote { get; set; }
    public string? PrivateDocumentUrl { get; set; } // Private only — NEVER returned publicly

    public Guid? VerifiedByUserId { get; set; }
    public string? VerifiedByRole { get; set; } // Police | SuperAdmin
    public DateTime? VerifiedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public string? ReviewNote { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? RevocationReason { get; set; }
}
