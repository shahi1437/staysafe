using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Roadmap;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public partial class ChatService : IChatService
{
    private readonly StaySpaceDbContext _context;

    public ChatService(StaySpaceDbContext context)
    {
        _context = context;
    }

    // Mask Bangladesh mobile numbers (e.g. +8801712345678, 01712-345678, 01811223344) to prevent off-platform scam harvesting
    [GeneratedRegex(@"(?:\+?88[\s\-]?)?01[3-9]\d(?:[\s\-]?\d){7}\b", RegexOptions.Compiled)]
    private static partial Regex BangladeshPhoneRegex();

    public static string MaskBangladeshPhoneNumbers(string body)
        => BangladeshPhoneRegex().Replace(body, "01***-****** [masked for safety]");

    public async Task<ChatConversationDto> StartOrGetConversationAsync(
        Guid participantId,
        string participantRole,
        StartConversationDto dto,
        CancellationToken ct = default)
    {
        if (dto == null || dto.PropertyId == Guid.Empty)
            throw new ValidationException("PropertyId is required.");

        var prop = await _context.Properties
            .Include(p => p.Owner)
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct);
        if (prop == null)
            throw new NotFoundException("Property not found.");
        if (prop.OwnerId == participantId)
            throw new ValidationException("Property owners cannot start a chat conversation with themselves.");

        var existing = await _context.ChatConversations
            .Include(c => c.Property)
            .Include(c => c.Owner)
            .Include(c => c.Participant)
            .FirstOrDefaultAsync(c =>
                c.PropertyId == dto.PropertyId &&
                c.OwnerId == prop.OwnerId &&
                c.ParticipantId == participantId &&
                !c.IsDeleted, ct);

        var now = DateTime.UtcNow;
        if (existing == null)
        {
            existing = new ChatConversation
            {
                PropertyId = prop.Id,
                OwnerId = prop.OwnerId,
                ParticipantId = participantId,
                ParticipantRole = participantRole == "Tenant" ? "Tenant" : "Seeker",
                LastMessageAt = now
            };
            _context.ChatConversations.Add(existing);
            await _context.SaveChangesAsync(ct);
        }

        if (!string.IsNullOrWhiteSpace(dto.InitialMessage))
        {
            await SendMessageAsync(existing.Id, participantId, new SendChatMessageDto { Body = dto.InitialMessage }, ct);
        }

        var list = await GetMyConversationsAsync(participantId, ct);
        return list.First(c => c.Id == existing.Id);
    }

    public async Task<List<ChatConversationDto>> GetMyConversationsAsync(Guid userId, CancellationToken ct = default)
    {
        var convs = await _context.ChatConversations
            .AsNoTracking()
            .Include(c => c.Property)
            .Include(c => c.Owner)
            .Include(c => c.Participant)
            .Where(c => !c.IsDeleted && (c.OwnerId == userId || c.ParticipantId == userId))
            .OrderByDescending(c => c.LastMessageAt)
            .Take(50)
            .ToListAsync(ct);

        var convIds = convs.Select(c => c.Id).ToList();
        var unreadMap = await _context.ChatMessages
            .AsNoTracking()
            .Where(m => convIds.Contains(m.ConversationId) && !m.IsDeleted && !m.IsRead && m.SenderId != userId)
            .GroupBy(m => m.ConversationId)
            .Select(g => new { ConversationId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ConversationId, x => x.Count, ct);

        var lastMsgMap = await _context.ChatMessages
            .AsNoTracking()
            .Where(m => convIds.Contains(m.ConversationId) && !m.IsDeleted)
            .GroupBy(m => m.ConversationId)
            .Select(g => new { ConversationId = g.Key, Body = g.OrderByDescending(x => x.CreatedAt).Select(x => x.Body).FirstOrDefault() })
            .ToDictionaryAsync(x => x.ConversationId, x => x.Body, ct);

        return convs.Select(c => new ChatConversationDto
        {
            Id = c.Id,
            PropertyId = c.PropertyId,
            PropertyTitle = c.Property?.Title ?? "Property Inquiry",
            OwnerId = c.OwnerId,
            OwnerName = c.Owner.FullName,
            ParticipantId = c.ParticipantId,
            ParticipantName = c.Participant.FullName,
            ParticipantRole = c.ParticipantRole,
            LastMessageAt = c.LastMessageAt,
            UnreadCount = unreadMap.TryGetValue(c.Id, out var u) ? u : 0,
            LastMessagePreview = lastMsgMap.TryGetValue(c.Id, out var b) ? b : null
        }).ToList();
    }

    public async Task<List<ChatMessageDto>> GetConversationMessagesAsync(Guid conversationId, Guid userId, CancellationToken ct = default)
    {
        var conv = await _context.ChatConversations
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == conversationId && !c.IsDeleted, ct);
        if (conv == null)
            throw new NotFoundException("Conversation not found.");
        if (conv.OwnerId != userId && conv.ParticipantId != userId)
            throw new UnauthorizedAccessException("You are not a participant in this conversation.");

        // Mark incoming messages as read
        var now = DateTime.UtcNow;
        var unread = await _context.ChatMessages
            .Where(m => m.ConversationId == conversationId && !m.IsDeleted && !m.IsRead && m.SenderId != userId)
            .ToListAsync(ct);
        foreach (var m in unread)
        {
            m.IsRead = true;
            m.ReadAt = now;
        }
        if (unread.Count > 0) await _context.SaveChangesAsync(ct);

        var msgs = await _context.ChatMessages
            .AsNoTracking()
            .Include(m => m.Sender)
            .Where(m => m.ConversationId == conversationId && !m.IsDeleted)
            .OrderBy(m => m.CreatedAt)
            .Take(200)
            .ToListAsync(ct);

        return msgs.Select(m => new ChatMessageDto
        {
            Id = m.Id,
            ConversationId = m.ConversationId,
            SenderId = m.SenderId,
            SenderName = m.Sender.FullName,
            Body = m.Body,
            IsRead = m.IsRead,
            CreatedAt = m.CreatedAt
        }).ToList();
    }

    public async Task<ChatMessageDto> SendMessageAsync(Guid conversationId, Guid senderId, SendChatMessageDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Body))
            throw new ValidationException("Message body cannot be empty.");

        var conv = await _context.ChatConversations
            .Include(c => c.Property)
            .FirstOrDefaultAsync(c => c.Id == conversationId && !c.IsDeleted, ct);
        if (conv == null)
            throw new NotFoundException("Conversation not found.");
        if (conv.OwnerId != senderId && conv.ParticipantId != senderId)
            throw new UnauthorizedAccessException("You are not authorized to send messages in this conversation.");

        var masked = MaskBangladeshPhoneNumbers(dto.Body.Trim());
        if (masked.Length > 2000) masked = masked[..2000];
        var now = DateTime.UtcNow;

        var msg = new ChatMessage
        {
            ConversationId = conversationId,
            SenderId = senderId,
            Body = masked,
            IsRead = false
        };
        conv.LastMessageAt = now;
        conv.UpdatedAt = now;

        var recipientId = conv.OwnerId == senderId ? conv.ParticipantId : conv.OwnerId;
        var sender = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == senderId, ct);

        _context.ChatMessages.Add(msg);
        _context.Notifications.Add(new Notification
        {
            UserId = recipientId,
            Title = $"New message from {sender.FullName}",
            Message = masked.Length > 120 ? masked[..120] + "..." : masked,
            Category = "Chat",
            TargetUrl = conv.OwnerId == recipientId ? "/portal/owner/chat" : "/portal/tenant/chat",
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);

        return new ChatMessageDto
        {
            Id = msg.Id,
            ConversationId = msg.ConversationId,
            SenderId = msg.SenderId,
            SenderName = sender.FullName,
            Body = msg.Body,
            IsRead = false,
            CreatedAt = msg.CreatedAt
        };
    }

    public async Task<OwnerResponseBadgeDto> GetOwnerResponseBadgeAsync(Guid ownerId, CancellationToken ct = default)
    {
        var convIds = await _context.ChatConversations
            .AsNoTracking()
            .Where(c => c.OwnerId == ownerId && !c.IsDeleted)
            .Select(c => c.Id)
            .ToListAsync(ct);

        if (convIds.Count == 0)
        {
            return new OwnerResponseBadgeDto { OwnerId = ownerId, TotalConversations = 0, BadgeLabel = "No Chat History Yet" };
        }

        var msgs = await _context.ChatMessages
            .AsNoTracking()
            .Where(m => convIds.Contains(m.ConversationId) && !m.IsDeleted)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync(ct);

        var responseMinutes = new List<double>();
        foreach (var group in msgs.GroupBy(m => m.ConversationId))
        {
            var firstIncoming = group.FirstOrDefault(m => m.SenderId != ownerId);
            if (firstIncoming == null) continue;
            var firstReply = group.FirstOrDefault(m => m.SenderId == ownerId && m.CreatedAt >= firstIncoming.CreatedAt);
            if (firstReply != null)
            {
                responseMinutes.Add((firstReply.CreatedAt - firstIncoming.CreatedAt).TotalMinutes);
            }
        }

        if (responseMinutes.Count == 0)
        {
            return new OwnerResponseBadgeDto { OwnerId = ownerId, TotalConversations = convIds.Count, BadgeLabel = "Response Time Pending" };
        }

        var avg = Math.Round(responseMinutes.Average(), 1);
        var label = avg <= 30 ? "Replies within 30 mins" : avg <= 180 ? "Replies within a few hours" : "Replies within 1 day";
        return new OwnerResponseBadgeDto
        {
            OwnerId = ownerId,
            TotalConversations = convIds.Count,
            AverageResponseMinutes = avg,
            BadgeLabel = label
        };
    }
}
