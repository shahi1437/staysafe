using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Messaging.DTOs;
using StaySpace.Application.Features.Messaging.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
[Route("api/v1/client/chat")]
[Produces("application/json")]
public class ChatController : ControllerBase
{
    private readonly IChatService _chatService;
    private readonly PrivateFiles _privateFiles;

    public ChatController(IChatService chatService, PrivateFiles privateFiles)
    {
        _chatService = chatService;
        _privateFiles = privateFiles;
    }

    [HttpGet("conversations")]
    [SwaggerOperation(Summary = "List semi-real-time chat conversations with phone privacy masking")]
    public async Task<IActionResult> GetConversations(CancellationToken ct)
    {
        var list = await _chatService.GetMyConversationsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<ChatConversationDto>>.Success(list));
    }

    [HttpPost("conversations")]
    [SwaggerOperation(Summary = "Open or resume a property inquiry conversation with the landlord")]
    public async Task<IActionResult> StartConversation([FromBody] StartConversationDto dto, CancellationToken ct)
    {
        var conv = await _chatService.StartOrGetConversationAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<ChatConversationDto>.Success(conv));
    }

    [HttpGet("conversations/{id}/messages")]
    [SwaggerOperation(Summary = "Fetch messages in a conversation (marks incoming unread messages read)")]
    public async Task<IActionResult> GetMessages([FromRoute] Guid id, CancellationToken ct)
    {
        var msgs = await _chatService.GetMessagesAsync(User.GetUserId(), id, ct);
        return Ok(ApiResponse<List<ChatMessageDto>>.Success(msgs));
    }

    [HttpPost("conversations/{id}/messages")]
    [SwaggerOperation(Summary = "Send a chat message with automatic server-side phone masking before booking confirmation")]
    public async Task<IActionResult> SendMessage([FromRoute] Guid id, [FromBody] SendChatMessageDto dto, CancellationToken ct)
    {
        dto.AttachmentUrl = string.IsNullOrWhiteSpace(dto.AttachmentUrl) ? null : HomeRecordController.Uploaded(_privateFiles, dto.AttachmentUrl);
        var msg = await _chatService.SendMessageAsync(User.GetUserId(), id, dto, ct);
        return Ok(ApiResponse<ChatMessageDto>.Success(msg));
    }
}
