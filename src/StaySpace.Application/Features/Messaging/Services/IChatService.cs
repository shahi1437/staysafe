using StaySpace.Application.Features.Messaging.DTOs;

namespace StaySpace.Application.Features.Messaging.Services;

public interface IChatService
{
    Task<List<ChatConversationDto>> GetMyConversationsAsync(Guid userId, CancellationToken ct = default);
    Task<ChatConversationDto> StartOrGetConversationAsync(Guid participantUserId, StartConversationDto dto, CancellationToken ct = default);
    Task<List<ChatMessageDto>> GetMessagesAsync(Guid userId, Guid conversationId, CancellationToken ct = default);
    Task<ChatMessageDto> SendMessageAsync(Guid userId, Guid conversationId, SendChatMessageDto dto, CancellationToken ct = default);
}
