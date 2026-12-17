using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Messaging;

public class ChatConversation : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid ParticipantUserId { get; set; }
    public Guid OwnerId { get; set; }
    public string? LastMessagePreview { get; set; }
    public DateTime LastMessageAt { get; set; } = DateTime.UtcNow;
    public bool AllowContactReveal { get; set; } = false;
}

public class ChatMessage : BaseEntity
{
    public Guid ConversationId { get; set; }
    public Guid SenderId { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool ContainsMaskedContact { get; set; }
    /// <summary>A private photo or voice message.</summary>
    public string? AttachmentUrl { get; set; }
    public DateTime SentAt { get; set; } = DateTime.UtcNow;
    public bool IsRead { get; set; } = false;
}
