namespace StaySpace.Application.Features.Safety.DTOs;

public class UpsertPropertySafetyProfileDto
{
    public bool HasCctv { get; set; }
    public bool Has24x7Guard { get; set; }
    public bool HasFemaleOnlyZone { get; set; }
    public bool HasSecureEntry { get; set; }
    public bool HasWellLitStreet { get; set; }
    public bool HasFemaleCaretaker { get; set; }
    public string? CurfewInfo { get; set; }
    public string? SafetyNotes { get; set; }
    public bool SubmitForVerification { get; set; } = true;
}

public class PropertySafetyProfileDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public string PropertyCity { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;

    public bool HasCctv { get; set; }
    public bool Has24x7Guard { get; set; }
    public bool HasFemaleOnlyZone { get; set; }
    public bool HasSecureEntry { get; set; }
    public bool HasWellLitStreet { get; set; }
    public bool HasFemaleCaretaker { get; set; }
    public string? CurfewInfo { get; set; }
    public string? SafetyNotes { get; set; }

    public int SafetyScore { get; set; }
    public string VerificationStatus { get; set; } = "Draft";
    public bool IsAdminVerified { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public string? AdminNote { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class ModerateSafetyProfileDto
{
    public string Action { get; set; } = "Verify"; // Verify, Reject, Revoke
    public string? AdminNote { get; set; }
}

public class UpsertEmergencyContactDto
{
    public string FullName { get; set; } = string.Empty;
    public string Relationship { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public bool IsPrimary { get; set; }
}

public class EmergencyContactDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Relationship { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public bool IsPrimary { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class EmergencyContactsResponseDto
{
    public List<EmergencyContactDto> Contacts { get; set; } = new();
    public LegacyEmergencyContactDto? LegacyProfileContact { get; set; }
}

public class LegacyEmergencyContactDto
{
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
}

public class StartSafetyCheckInDto
{
    public string VisitTitle { get; set; } = string.Empty;
    public Guid? PropertyId { get; set; }
    public int DurationMinutes { get; set; } = 60; // 30, 60, or 120
    public bool LocationConsentGranted { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
}

public class ExtendSafetyCheckInDto
{
    public int AdditionalMinutes { get; set; } = 30; // 15, 30, or 60
}

public class TriggerSosDto
{
    public Guid? CheckInId { get; set; }
    public Guid? PropertyId { get; set; }
    public string? Note { get; set; }
    public bool LocationConsentGranted { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
}

public class ResolveSafetyIncidentDto
{
    public string ResolutionNote { get; set; } = string.Empty;
}

public class NotificationChannelStatusDto
{
    public string Channel { get; set; } = string.Empty; // InApp, Email, WebPush
    public string Status { get; set; } = string.Empty; // Sent, NotConfigured, Failed, Skipped
    public int RecipientsCount { get; set; }
    public string? Detail { get; set; }
}

public class SafetyCheckInDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? UserFullName { get; set; }
    public Guid? PropertyId { get; set; }
    public string? PropertyTitle { get; set; }
    public string? PropertyArea { get; set; }
    public string VisitTitle { get; set; } = string.Empty;
    public string? ShareToken { get; set; } // Returned ONCE on creation; null on subsequent reads
    public DateTime ShareLinkExpiresAt { get; set; }
    public bool IsShareRevoked { get; set; }
    public int DurationMinutes { get; set; }
    public DateTime ExpectedCheckInAt { get; set; }
    public DateTime? CheckedInAt { get; set; }
    public string Status { get; set; } = "Active";
    public bool LocationConsentGranted { get; set; }
    public double? LastKnownLatitude { get; set; }
    public double? LastKnownLongitude { get; set; }
    public DateTime? EscalatedAt { get; set; }
    public DateTime? SosTriggeredAt { get; set; }
    public string? SosNote { get; set; }
    public List<NotificationChannelStatusDto> NotificationDeliveries { get; set; } = new();
    public DateTime? ResolvedAt { get; set; }
    public string? ResolutionNote { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PublicSafetyShareDto
{
    public string VisitTitle { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? PropertyTitle { get; set; }
    public string? PropertyArea { get; set; }
    public DateTime ExpectedCheckInAt { get; set; }
    public DateTime LastStatusUpdateAt { get; set; }
    public bool LocationShared { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string Disclaimer { get; set; } = "Location is only shown when explicitly authorized by the user and is not continuously tracked when the browser is closed.";
}

public class OverdueProcessingResultDto
{
    public int ScannedCount { get; set; }
    public int EscalatedCount { get; set; }
    public DateTime ProcessedAtUtc { get; set; }
    public List<NotificationChannelStatusDto> LastDeliveryStatuses { get; set; } = new();
}

public class SafetyAuditLogDto
{
    public Guid Id { get; set; }
    public string ActorEmail { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string TargetType { get; set; } = string.Empty;
    public string TargetId { get; set; } = string.Empty;
    public string Details { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
