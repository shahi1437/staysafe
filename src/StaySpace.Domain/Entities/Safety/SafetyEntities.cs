using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Safety;

public class PropertySafetyProfile : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public bool HasCctv { get; set; }
    public bool Has24x7Guard { get; set; }
    public bool HasFemaleOnlyZone { get; set; }
    public bool HasSecureEntry { get; set; }
    public bool HasWellLitStreet { get; set; }
    public bool HasFemaleCaretaker { get; set; }

    public string? CurfewInfo { get; set; }
    public string? SafetyNotes { get; set; }

    public int SafetyScore { get; set; } // 0-100 deterministic score

    public string VerificationStatus { get; set; } = "Draft"; // Draft, PendingReview, Verified, Rejected, Revoked
    public bool IsAdminVerified { get; set; }
    public Guid? VerifiedByAdminId { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public string? AdminNote { get; set; }
}

public class EmergencyContact : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string FullName { get; set; } = string.Empty;
    public string Relationship { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public bool IsPrimary { get; set; }
}

public class SafetyCheckIn : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public Guid? PropertyId { get; set; }
    public Property? Property { get; set; }

    public string VisitTitle { get; set; } = string.Empty;

    // SHA-256 hex digest of cryptographically random share token (raw token is NEVER persisted)
    public string ShareTokenHash { get; set; } = string.Empty;
    public DateTime ShareLinkExpiresAt { get; set; }
    public bool IsShareRevoked { get; set; }

    public int DurationMinutes { get; set; } = 60;
    public DateTime ExpectedCheckInAt { get; set; }
    public DateTime? CheckedInAt { get; set; }

    // Active, Safe, Overdue, SosTriggered, Resolved
    public string Status { get; set; } = "Active";

    public bool LocationConsentGranted { get; set; }
    public double? LastKnownLatitude { get; set; }
    public double? LastKnownLongitude { get; set; }

    public DateTime? EscalatedAt { get; set; }
    public DateTime? SosTriggeredAt { get; set; }
    public string? SosNote { get; set; }
    public string? NotificationDeliverySummary { get; set; }

    public Guid? ResolvedByAdminId { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public string? ResolutionNote { get; set; }
}
