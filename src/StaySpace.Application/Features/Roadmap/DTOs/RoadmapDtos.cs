namespace StaySpace.Application.Features.Roadmap.DTOs;

// --- B1. REAL-TIME CHAT ---
public class StartConversationDto
{
    public Guid PropertyId { get; set; }
    public string InitialMessage { get; set; } = string.Empty;
}

public class SendChatMessageDto
{
    public string Body { get; set; } = string.Empty;
}

public class ChatMessageDto
{
    public Guid Id { get; set; }
    public Guid ConversationId { get; set; }
    public Guid SenderId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ChatConversationDto
{
    public Guid Id { get; set; }
    public Guid? PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public Guid ParticipantId { get; set; }
    public string ParticipantName { get; set; } = string.Empty;
    public string ParticipantRole { get; set; } = string.Empty;
    public DateTime LastMessageAt { get; set; }
    public int UnreadCount { get; set; }
    public string? LastMessagePreview { get; set; }
}

// --- B2. DEPOSIT TRACKER & DISPUTES ---
public class CreateDepositLedgerDto
{
    public Guid PropertyId { get; set; }
    public Guid? BookingId { get; set; }
    public Guid? TenantId { get; set; }
    public string? TenantEmail { get; set; }
    public decimal OriginalAmount { get; set; }
    public string? Note { get; set; }
}

public class RecordDepositActionDto
{
    public string EntryType { get; set; } = "Deduction"; // Deduction | Refund
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceImageUrl { get; set; }
}

public class OpenDepositDisputeDto
{
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceImageUrl { get; set; }
}

public class ResolveDepositDisputeDto
{
    public string ResolutionNote { get; set; } = string.Empty;
    public decimal? AdjustedRefundAmount { get; set; }
}

public class DepositLedgerEntryDto
{
    public Guid Id { get; set; }
    public string EntryType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceImageUrl { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class DepositDisputeDto
{
    public Guid Id { get; set; }
    public Guid DepositLedgerId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceImageUrl { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ResolutionNote { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
}

public class DepositLedgerDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public Guid TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal CurrentHeldAmount { get; set; }
    public decimal TotalDeducted { get; set; }
    public decimal TotalRefunded { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public List<DepositLedgerEntryDto> Entries { get; set; } = new();
    public List<DepositDisputeDto> Disputes { get; set; } = new();
    public string Disclaimer { get; set; } =
        "This deposit ledger records owner-tenant deposit history and dispute mediation notes only. StaySpace does not hold funds in escrow or execute automated bank settlements.";
}

// --- B3. WEB PUSH SUBSCRIPTION ---
public class UpsertWebPushSubscriptionDto
{
    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
}

// --- C1. SCAM DETECTION ---
public class ScamRiskReportDto
{
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public decimal BaseRent { get; set; }
    public int RiskScore { get; set; } // 0..100
    public string RiskLevel { get; set; } = "Low"; // Low | Medium | High
    public List<string> Indicators { get; set; } = new();
    public string ModerationNotice { get; set; } =
        "Automated risk indicators are for Admin moderation review only and never automatically reject or accuse a listing.";
}

// --- C2. AREA RENTAL INDEX ---
public class AreaRentalIndexDto
{
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public int ListingCount { get; set; }
    public bool HasSufficientData { get; set; }
    public decimal? MedianRentBdt { get; set; }
    public decimal? MinRentBdt { get; set; }
    public decimal? MaxRentBdt { get; set; }
    public string Currency { get; set; } = "BDT";
    public string PeriodLabel { get; set; } = string.Empty;
}

// --- C3. ROOMMATE MATCHING ---
public class UpsertRoommateProfileDto
{
    public bool IsOptedIn { get; set; }
    public string PreferredArea { get; set; } = "Dhaka";
    public decimal MaxBudget { get; set; } = 8000;
    public string SleepSchedule { get; set; } = "Flexible";
    public string FoodPreference { get; set; } = "Any";
    public string SmokingPolicy { get; set; } = "NoSmoking";
    public string StudyWorkMode { get; set; } = "Quiet";
    public int CleanlinessLevel { get; set; } = 4;
    public string? Bio { get; set; }
}

public class RoommateMatchDto
{
    public Guid ProfileId { get; set; }
    public string DisplayName { get; set; } = string.Empty; // First name only — privacy preserving
    public string PreferredArea { get; set; } = string.Empty;
    public decimal MaxBudget { get; set; }
    public string SleepSchedule { get; set; } = string.Empty;
    public string FoodPreference { get; set; } = string.Empty;
    public string SmokingPolicy { get; set; } = string.Empty;
    public string StudyWorkMode { get; set; } = string.Empty;
    public int CleanlinessLevel { get; set; }
    public string? Bio { get; set; }
    public int CompatibilityScore { get; set; } // 0..100
    public List<string> ScoreBreakdown { get; set; } = new();
}

// --- C4. DISTANCE & COMMUTE ---
public class CommuteEstimateDto
{
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public decimal BaseRent { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public double DistanceKm { get; set; }
    public int EstimatedDriveMinutes { get; set; }
    public int EstimatedTransitMinutes { get; set; }
    public string Source { get; set; } = "HaversineFallback";
}

// --- E. GROWTH, TRUST & PRIVACY ---
public class CreatePropertyQuestionDto
{
    public string QuestionText { get; set; } = string.Empty;
}

public class AnswerPropertyQuestionDto
{
    public string AnswerText { get; set; } = string.Empty;
}

public class PropertyQuestionDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string AskedByName { get; set; } = string.Empty;
    public string QuestionText { get; set; } = string.Empty;
    public string? AnswerText { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? AnsweredAt { get; set; }
}

public class CreateVisitScheduleDto
{
    public Guid PropertyId { get; set; }
    public DateTime ScheduledStartUtc { get; set; }
    public int DurationMinutes { get; set; } = 30;
    public string? Notes { get; set; }
}

public class VisitScheduleDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public Guid SeekerId { get; set; }
    public string SeekerName { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public DateTime ScheduledStartUtc { get; set; }
    public int DurationMinutes { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class OwnerResponseBadgeDto
{
    public Guid OwnerId { get; set; }
    public int TotalConversations { get; set; }
    public double? AverageResponseMinutes { get; set; }
    public string BadgeLabel { get; set; } = "New Owner";
}

public class BulkModeratePropertiesDto
{
    public List<Guid> PropertyIds { get; set; } = new();
    public bool Approve { get; set; }
    public string? Reason { get; set; }
}

public class BulkModerationResultDto
{
    public int RequestedCount { get; set; }
    public int UpdatedCount { get; set; }
    public string Action { get; set; } = string.Empty;
}

public class DeleteAccountRequestDto
{
    public string ConfirmationText { get; set; } = string.Empty; // Must be "DELETE MY ACCOUNT"
}
