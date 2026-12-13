using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Safety;

public class SafetyProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public string TrustedContact1Name { get; set; } = string.Empty;
    public string TrustedContact1Phone { get; set; } = string.Empty;
    public string? TrustedContact1Email { get; set; }
    public string? TrustedContact2Name { get; set; }
    public string? TrustedContact2Phone { get; set; }
    public string? TrustedContact2Email { get; set; }
    public bool ShareLocationWithConsent { get; set; } = false;
    public bool SoloModeEnabled { get; set; } = true;
    public int DefaultCheckInMinutes { get; set; } = 60;
}

public class SafetyCheckIn : BaseEntity
{
    public Guid UserId { get; set; }
    public string DestinationLabel { get; set; } = "Commute / Safe Arrival";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpectedCheckInAt { get; set; }
    public DateTime? ConfirmedOkAt { get; set; }
    // Status: Active | SafeConfirmed | OverdueAlerted | Cancelled
    public string Status { get; set; } = "Active";
    public double? ConsentLatitude { get; set; }
    public double? ConsentLongitude { get; set; }
}

public class SosAlert : BaseEntity
{
    public Guid UserId { get; set; }
    // TriggeredVia: OneTapSOS | TimerExpired
    public string TriggeredVia { get; set; } = "OneTapSOS";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string Message { get; set; } = "Emergency SOS triggered from StaySpace Safety Mode.";
    public string? WhatsAppShareUrl { get; set; }
    public string? TelegramShareUrl { get; set; }
    // Status: Active | Acknowledged | Resolved
    public string Status { get; set; } = "Active";
    /// <summary>How many trusted contacts the alert email was actually accepted for.</summary>
    public int ContactsNotified { get; set; }
    public Guid? ResolvedByAdminId { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public string? AdminNote { get; set; }
}
