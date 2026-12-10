using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;

namespace StaySpace.API.Hubs;

[Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
public class ChatHub : Hub
{
    private readonly IChatService _chatService;

    public ChatHub(IChatService chatService)
    {
        _chatService = chatService;
    }

    public async Task JoinConversation(Guid conversationId)
    {
        // Enforce conversation ownership before joining SignalR group
        await _chatService.GetConversationMessagesAsync(conversationId, Context.User!.GetUserId());
        await Groups.AddToGroupAsync(Context.ConnectionId, $"conv-{conversationId}");
    }

    public async Task SendMessage(Guid conversationId, string body)
    {
        var senderId = Context.User!.GetUserId();
        var saved = await _chatService.SendMessageAsync(conversationId, senderId, new SendChatMessageDto { Body = body });
        await Clients.Group($"conv-{conversationId}").SendAsync("ReceiveMessage", saved);
    }
}
