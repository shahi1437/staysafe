using StaySpace.Domain.Common;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;

namespace StaySpace.Domain.Entities.Roadmap;

// ============================================================================
// B1. REAL-TIME CHAT (OWNER <-> SEEKER / TENANT)
// ============================================================================

public class ChatConversation : BaseEntity
{
    public Guid? PropertyId { get; set; }
    public Property? Property { get; set; }

    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public Guid ParticipantId { get; set; }
    public ApplicationUser Participant { get; set; } = null!;

    public string ParticipantRole { get; set; } = "Seeker"; // Seeker | Tenant
    public DateTime LastMessageAt { get; set; } = DateTime.UtcNow;
    public ICollection<ChatMessage> Messages { get; set; } = new List<ChatMessage>();
}

public class ChatMessage : BaseEntity
{
    public Guid ConversationId { get; set; }
    public ChatConversation Conversation { get; set; } = null!;

    public Guid SenderId { get; set; }
    public ApplicationUser Sender { get; set; } = null!;

    public string Body { get; set; } = string.Empty;
    public bool IsRead { get; set; } = false;
    public DateTime? ReadAt { get; set; }
}

// ============================================================================
// B2. DEPOSIT TRACKER & DISPUTE RESOLUTION (RECORD LEDGER — NOT ESCROW)
// ============================================================================

public class DepositLedger : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid? BookingId { get; set; }

    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public Guid TenantId { get; set; }
    public ApplicationUser Tenant { get; set; } = null!;

    public decimal OriginalAmount { get; set; }
    public decimal CurrentHeldAmount { get; set; }
    public decimal TotalDeducted { get; set; }
    public decimal TotalRefunded { get; set; }
    public string Status { get; set; } = "Held"; // Held | PartiallyRefunded | Refunded | Disputed
}

public class DepositLedgerEntry : BaseEntity
{
    public Guid DepositLedgerId { get; set; }
    public DepositLedger DepositLedger { get; set; } = null!;

    public Guid ActorId { get; set; }
    public string EntryType { get; set; } = "InitialHold"; // InitialHold | Deduction | Refund | DisputeOpened | AdminMediation
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceImageUrl { get; set; }
}

public class DepositDispute : BaseEntity
{
    public Guid DepositLedgerId { get; set; }
    public DepositLedger DepositLedger { get; set; } = null!;

    public Guid OpenedByUserId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceImageUrl { get; set; }
    public string Status { get; set; } = "Open"; // Open | UnderReview | Resolved
    public Guid? ResolvedByAdminId { get; set; }
    public string? ResolutionNote { get; set; }
    public DateTime? ResolvedAt { get; set; }
}

// ============================================================================
// B3. WEB PUSH SUBSCRIPTIONS (VAPID)
// ============================================================================

public class WebPushSubscription : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

// ============================================================================
// C3. ROOMMATE MATCHING (OPT-IN, TRANSPARENT 0-100 COMPATIBILITY)
// ============================================================================

public class RoommateProfile : BaseEntity
{
    public Guid UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;

    public bool IsOptedIn { get; set; } = false;
    public string PreferredArea { get; set; } = "Dhaka";
    public decimal MaxBudget { get; set; } = 8000;
    public string SleepSchedule { get; set; } = "Flexible"; // EarlyBird | Flexible | NightOwl
    public string FoodPreference { get; set; } = "Any"; // Any | Halal | Vegetarian
    public string SmokingPolicy { get; set; } = "NoSmoking"; // NoSmoking | OutsideOnly | Okay
    public string StudyWorkMode { get; set; } = "Quiet"; // Quiet | Moderate | Social
    public int CleanlinessLevel { get; set; } = 4; // 1..5
    public string? Bio { get; set; }
}

// ============================================================================
// E. GROWTH & TRUST: NEIGHBORHOOD Q&A + VISIT SCHEDULER
// ============================================================================

public class PropertyQuestion : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid AskedByUserId { get; set; }
    public ApplicationUser AskedByUser { get; set; } = null!;

    public string QuestionText { get; set; } = string.Empty;
    public string? AnswerText { get; set; }
    public Guid? AnsweredByUserId { get; set; }
    public DateTime? AnsweredAt { get; set; }
}

public class PropertyVisitSchedule : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Property Property { get; set; } = null!;

    public Guid SeekerId { get; set; }
    public ApplicationUser Seeker { get; set; } = null!;

    public Guid OwnerId { get; set; }
    public ApplicationUser Owner { get; set; } = null!;

    public DateTime ScheduledStartUtc { get; set; }
    public int DurationMinutes { get; set; } = 30;
    public string? Notes { get; set; }
    public string Status { get; set; } = "Requested"; // Requested | Confirmed | Cancelled | Completed
}
