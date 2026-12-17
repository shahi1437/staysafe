namespace StaySpace.Application.Features.Messaging.DTOs;

public class ChatConversationDto
{
    public Guid Id { get; set; }
    public Guid PropertyId { get; set; }
    public string PropertyTitle { get; set; } = string.Empty;
    public string PropertyArea { get; set; } = string.Empty;
    public Guid OtherUserId { get; set; }
    public string OtherUserName { get; set; } = string.Empty;
    public string OtherUserMaskedPhone { get; set; } = string.Empty;
    public bool AllowContactReveal { get; set; }
    public string LastMessagePreview { get; set; } = string.Empty;
    public DateTime LastMessageAt { get; set; }
    public int UnreadCount { get; set; }
}

public class ChatMessageDto
{
    public Guid Id { get; set; }
    public Guid ConversationId { get; set; }
    public Guid SenderId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public bool IsMine { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool ContainsMaskedContact { get; set; }
    /// <summary>Signed when it is sent.</summary>
    public string? AttachmentUrl { get; set; }
    public DateTime SentAt { get; set; }
    public bool IsRead { get; set; }
}

public class StartConversationDto
{
    public Guid PropertyId { get; set; }
    public string? InitialMessage { get; set; }
}

public class SendChatMessageDto
{
    public string? AttachmentUrl { get; set; }
    public string Body { get; set; } = string.Empty;
}
