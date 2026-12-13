namespace StaySpace.Application.Features.Safety.DTOs;

public class SafetyProfileDto
{
    public string TrustedContact1Name { get; set; } = string.Empty;
    public string TrustedContact1Phone { get; set; } = string.Empty;
    public string? TrustedContact1Email { get; set; }
    public string? TrustedContact2Name { get; set; }
    public string? TrustedContact2Phone { get; set; }
    public string? TrustedContact2Email { get; set; }
    public bool ShareLocationWithConsent { get; set; }
    public bool SoloModeEnabled { get; set; } = true;
    public int DefaultCheckInMinutes { get; set; } = 60;
}

public class SafetyCheckInDto
{
    public Guid Id { get; set; }
    public string DestinationLabel { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime ExpectedCheckInAt { get; set; }
    public DateTime? ConfirmedOkAt { get; set; }
    public string Status { get; set; } = "Active";
    public int RemainingSeconds { get; set; }
}

public class SosAlertDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string UserPhone { get; set; } = string.Empty;
    public string TriggeredVia { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? WhatsAppShareUrl { get; set; }
    public string? TelegramShareUrl { get; set; }
    public string Status { get; set; } = "Active";
    public int ContactsNotified { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public string? AdminNote { get; set; }
}

public class SafetyCenterStatusDto
{
    /// <summary>Whether trusted contacts can be alerted by email.</summary>
    public bool EmailAlertsOn { get; set; }
    public SafetyProfileDto Profile { get; set; } = new();
    public SafetyCheckInDto? ActiveCheckIn { get; set; }
    public List<SosAlertDto> RecentAlerts { get; set; } = new();
}

public class StartSafetyCheckInDto
{
    public string DestinationLabel { get; set; } = "Safe Return Home";
    public int DurationMinutes { get; set; } = 30;
    public bool LocationConsentGranted { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
}

public class TriggerSosDto
{
    public bool LocationConsentGranted { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string? Note { get; set; }
}
