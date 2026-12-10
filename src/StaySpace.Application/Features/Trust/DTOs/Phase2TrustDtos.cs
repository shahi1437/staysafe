namespace StaySpace.Application.Features.Trust.DTOs;

// ============================================================================
// MODULE 2, 3, 4: DIGITAL RENTAL AGREEMENT, QR VERIFICATION & EMAIL OTP SIGNING
// ============================================================================

public class CreateDigitalAgreementDto
{
    public Guid? BookingId { get; set; }
    public Guid PropertyId { get; set; }
    public Guid? TenantId { get; set; }
    public string? TenantEmail { get; set; }
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string TermsAndConditions { get; set; } = string.Empty;
    public string? OwnerResponsibilities { get; set; }
    public string? TenantResponsibilities { get; set; }
    public bool SendForSignatureImmediately { get; set; } = true;
}

public class UpdateDigitalAgreementDto
{
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string TermsAndConditions { get; set; } = string.Empty;
    public string? OwnerResponsibilities { get; set; }
    public string? TenantResponsibilities { get; set; }
    public string? ChangeSummary { get; set; }
    public bool SendForSignature { get; set; } = false;
}

public class AgreementVersionDto
{
    public Guid Id { get; set; }
    public int VersionNumber { get; set; }
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string? TermsAndConditions { get; set; }
    public string? OwnerResponsibilities { get; set; }
    public string? TenantResponsibilities { get; set; }
    public string DocumentHash { get; set; } = string.Empty;
    public string ChangeSummary { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class DigitalAgreementDto
{
    public Guid Id { get; set; }
    public Guid? BookingId { get; set; }
    public Guid? PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string PropertyCity { get; set; } = string.Empty;

    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public string OwnerEmail { get; set; } = string.Empty;

    public Guid TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantEmail { get; set; } = string.Empty;

    public string AgreementNumber { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft";
    public int VersionNumber { get; set; } = 1;
    public string DocumentHash { get; set; } = string.Empty;
    public string QrVerificationCode { get; set; } = string.Empty;

    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string? TermsAndConditions { get; set; }
    public string? OwnerResponsibilities { get; set; }
    public string? TenantResponsibilities { get; set; }

    public bool IsSignedByOwner { get; set; }
    public DateTime? OwnerSignedAt { get; set; }
    public bool IsSignedByTenant { get; set; }
    public DateTime? TenantSignedAt { get; set; }
    public bool IsSigned { get; set; }
    public DateTime? SignedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? RevocationReason { get; set; }

    public DateTime CreatedAt { get; set; }
    public List<AgreementVersionDto> Versions { get; set; } = new();
    public string LegalDisclaimer { get; set; } =
        "Email OTP confirmation records signing intent, timestamp, and document hash for platform auditability; it does not automatically constitute a government-notarized deed without applicable legal validation.";
}

/// <summary>
/// Strictly sanitized public QR verification DTO.
/// NEVER exposes phone numbers, emails, NIDs, private addresses, or signature metadata.
/// </summary>
public class PublicAgreementVerificationDto
{
    public bool IsAuthentic { get; set; }
    public string AgreementNumber { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int VersionNumber { get; set; }
    public string DocumentHash { get; set; } = string.Empty;
    public bool IsRevoked { get; set; }
    public DateTime? RevokedAt { get; set; }
    public DateTime IssuedAt { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool IsFullySigned { get; set; }
    public DateTime? SignedAt { get; set; }
    public string? PropertyTitle { get; set; }
    public string? PropertyArea { get; set; }
}

public class RequestAgreementOtpResponseDto
{
    public Guid ChallengeId { get; set; }
    public DateTime ExpiresAtUtc { get; set; }
    public int VersionNumber { get; set; }
    public string DocumentHash { get; set; } = string.Empty;
    public string DeliveryStatus { get; set; } = string.Empty; // Sent | NotConfigured | Failed | DevTestOnly
    public string DeliveryDetail { get; set; } = string.Empty;
    /// <summary>
    /// ONLY populated in explicit Testing environment when SMTP is not configured; ALWAYS null in Production.
    /// </summary>
    public string? DevTestOtpCode { get; set; }
}

public class VerifyAgreementOtpDto
{
    public string OtpCode { get; set; } = string.Empty;
    public int ExpectedVersionNumber { get; set; }
    public string ExpectedDocumentHash { get; set; } = string.Empty;
}

public class UpdateAgreementStatusDto
{
    public string Status { get; set; } = string.Empty; // Active, Cancelled, Expired
    public string? Reason { get; set; }
}

// ============================================================================
// MODULE 5: PROPERTY POLICE VERIFICATION SYSTEM
// ============================================================================

public class SubmitPoliceVerificationDto
{
    public string? SubmissionNote { get; set; }
    public string? PrivateDocumentUrl { get; set; }
}

public class ReviewPoliceVerificationDto
{
    public string Action { get; set; } = "Approve"; // Approve | Reject | Revoke
    public string? ReviewNote { get; set; }
    public int ValidityDays { get; set; } = 365;
}

public class PropertyPoliceVerificationDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string PropertyCity { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;

    public string Status { get; set; } = "PendingReview";
    public bool IsVerifiedActive { get; set; }
    public bool IsExpired { get; set; }
    public string? SubmissionNote { get; set; }
    public string? PrivateDocumentUrl { get; set; } // ONLY visible to Owner, Police, SuperAdmin
    public string? VerifiedByRole { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public string? ReviewNote { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? RevocationReason { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string Disclaimer { get; set; } =
        "StaySpace Police Verification reflects an authorized platform review by a registered officer or SuperAdmin and does not claim live integration with external government police databases.";
}

/// <summary>
/// Strictly sanitized public badge for listings (NO private documents or personal identity details).
/// </summary>
public class PublicPropertyPoliceBadgeDto
{
    public Guid PropertyId { get; set; }
    public string Status { get; set; } = "Unverified";
    public bool IsVerified { get; set; }
    public bool IsExpired { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
}
