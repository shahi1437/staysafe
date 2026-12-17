using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Messaging.DTOs;
using StaySpace.Application.Features.Messaging.Services;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Messaging;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public partial class ChatService : IChatService
{
    private readonly StaySpaceDbContext _context;

    public ChatService(StaySpaceDbContext context)
    {
        _context = context;
    }

    [GeneratedRegex(@"(?:\+?88[\s\-]?)?01[3-9](?:[\s\-]?\d){8}", RegexOptions.Compiled)]
    private static partial Regex BangladeshPhoneRegex();

    public async Task<List<ChatConversationDto>> GetMyConversationsAsync(Guid userId, CancellationToken ct = default)
    {
        var convs = await _context.ChatConversations.AsNoTracking()
            .Where(c => !c.IsDeleted && (c.ParticipantUserId == userId || c.OwnerId == userId))
            .OrderByDescending(c => c.LastMessageAt)
            .ToListAsync(ct);

        if (convs.Count == 0)
            return new List<ChatConversationDto>();

        var propIds = convs.Select(c => c.PropertyId).Distinct().ToList();
        var userIds = convs.SelectMany(c => new[] { c.ParticipantUserId, c.OwnerId }).Distinct().ToList();
        var convIds = convs.Select(c => c.Id).ToList();

        var props = await _context.Properties.AsNoTracking()
            .Where(p => propIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        var users = await _context.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, ct);

        var unreadMap = await _context.ChatMessages.AsNoTracking()
            .Where(m => convIds.Contains(m.ConversationId) && m.SenderId != userId && !m.IsRead && !m.IsDeleted)
            .GroupBy(m => m.ConversationId)
            .Select(g => new { ConversationId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ConversationId, x => x.Count, ct);

        var result = new List<ChatConversationDto>();
        foreach (var c in convs)
        {
            props.TryGetValue(c.PropertyId, out var prop);
            var otherId = c.OwnerId == userId ? c.ParticipantUserId : c.OwnerId;
            users.TryGetValue(otherId, out var otherUser);
            unreadMap.TryGetValue(c.Id, out var unread);

            result.Add(new ChatConversationDto
            {
                Id = c.Id,
                PropertyId = c.PropertyId,
                PropertyTitle = prop?.Title ?? "Residence",
                PropertyArea = prop?.Area ?? "Dhaka",
                OtherUserId = otherId,
                OtherUserName = otherUser?.FullName ?? "StaySpace Member",
                OtherUserMaskedPhone = c.AllowContactReveal ? (otherUser?.Phone ?? string.Empty) : MaskPhoneNumber(otherUser?.Phone),
                AllowContactReveal = c.AllowContactReveal,
                LastMessagePreview = c.LastMessagePreview ?? string.Empty,
                LastMessageAt = c.LastMessageAt,
                UnreadCount = unread
            });
        }

        return result;
    }

    public async Task<ChatConversationDto> StartOrGetConversationAsync(Guid participantUserId, StartConversationDto dto, CancellationToken ct = default)
    {
        var prop = await _context.Properties.AsNoTracking()
            .Include(p => p.Owner)
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct)
            ?? throw new NotFoundException("Property listing not found.");

        if (prop.OwnerId == participantUserId)
            throw new ValidationException("You cannot open a property inquiry chat with yourself.");

        bool hasApprovedBooking = await _context.Bookings.AnyAsync(b =>
            b.PropertyId == prop.Id &&
            b.SeekerId == participantUserId &&
            (b.Status == BookingStatus.Approved || b.Status == BookingStatus.CheckedIn) &&
            !b.IsDeleted, ct);

        var conv = await _context.ChatConversations
            .FirstOrDefaultAsync(c => c.PropertyId == prop.Id && c.ParticipantUserId == participantUserId && c.OwnerId == prop.OwnerId && !c.IsDeleted, ct);

        if (conv == null)
        {
            conv = new ChatConversation
            {
                PropertyId = prop.Id,
                ParticipantUserId = participantUserId,
                OwnerId = prop.OwnerId,
                AllowContactReveal = hasApprovedBooking,
                LastMessageAt = DateTime.UtcNow
            };
            _context.ChatConversations.Add(conv);
            await _context.SaveChangesAsync(ct);
        }
        else if (hasApprovedBooking && !conv.AllowContactReveal)
        {
            conv.AllowContactReveal = true;
            await _context.SaveChangesAsync(ct);
        }

        if (!string.IsNullOrWhiteSpace(dto.InitialMessage))
        {
            await SendMessageAsync(participantUserId, conv.Id, new SendChatMessageDto { Body = dto.InitialMessage }, ct);
        }

        var list = await GetMyConversationsAsync(participantUserId, ct);
        return list.First(x => x.Id == conv.Id);
    }

    public async Task<List<ChatMessageDto>> GetMessagesAsync(Guid userId, Guid conversationId, CancellationToken ct = default)
    {
        var conv = await _context.ChatConversations
            .FirstOrDefaultAsync(c => c.Id == conversationId && !c.IsDeleted, ct)
            ?? throw new NotFoundException("Conversation not found.");

        if (conv.ParticipantUserId != userId && conv.OwnerId != userId)
            throw new UnauthorizedAccessException("Access denied to this conversation.");

        var msgs = await _context.ChatMessages
            .Where(m => m.ConversationId == conversationId && !m.IsDeleted)
            .OrderBy(m => m.SentAt)
            .ToListAsync(ct);

        bool markedAny = false;
        foreach (var m in msgs.Where(x => x.SenderId != userId && !x.IsRead))
        {
            m.IsRead = true;
            markedAny = true;
        }
        if (markedAny)
            await _context.SaveChangesAsync(ct);

        var senderIds = msgs.Select(m => m.SenderId).Distinct().ToList();
        var users = await _context.Users.AsNoTracking()
            .Where(u => senderIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FullName, ct);

        return msgs.Select(m => new ChatMessageDto
        {
            Id = m.Id,
            ConversationId = m.ConversationId,
            SenderId = m.SenderId,
            SenderName = users.GetValueOrDefault(m.SenderId, "Member"),
            IsMine = m.SenderId == userId,
            Body = m.Body,
            ContainsMaskedContact = m.ContainsMaskedContact,
            AttachmentUrl = m.AttachmentUrl,
            SentAt = m.SentAt,
            IsRead = m.IsRead
        }).ToList();
    }

    public async Task<ChatMessageDto> SendMessageAsync(Guid userId, Guid conversationId, SendChatMessageDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Body) && dto.AttachmentUrl == null)
            throw new ValidationException("Message cannot be empty.");

        var conv = await _context.ChatConversations
            .FirstOrDefaultAsync(c => c.Id == conversationId && !c.IsDeleted, ct)
            ?? throw new NotFoundException("Conversation not found.");

        if (conv.ParticipantUserId != userId && conv.OwnerId != userId)
            throw new UnauthorizedAccessException("Access denied to this conversation.");

        var rawBody = string.IsNullOrWhiteSpace(dto.Body)
            ? dto.AttachmentUrl!.EndsWith(".jpg") || dto.AttachmentUrl.EndsWith(".jpeg") || dto.AttachmentUrl.EndsWith(".png") || dto.AttachmentUrl.EndsWith(".webp") ? "📷" : "🎤"
            : dto.Body.Trim();
        if (rawBody.Length > 1400) rawBody = rawBody[..1400];

        bool masked = false;
        string sanitizedBody = rawBody;
        if (!conv.AllowContactReveal)
        {
            sanitizedBody = BangladeshPhoneRegex().Replace(rawBody, match =>
            {
                masked = true;
                return MaskPhoneNumber(match.Value);
            });
        }

        var now = DateTime.UtcNow;
        var msg = new ChatMessage
        {
            ConversationId = conv.Id,
            SenderId = userId,
            Body = sanitizedBody,
            ContainsMaskedContact = masked,
            AttachmentUrl = dto.AttachmentUrl,
            SentAt = now,
            IsRead = false
        };

        _context.ChatMessages.Add(msg);
        conv.LastMessagePreview = sanitizedBody.Length > 120 ? sanitizedBody[..120] : sanitizedBody;
        conv.LastMessageAt = now;
        conv.UpdatedAt = now;

        var sender = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        var recipientId = conv.OwnerId == userId ? conv.ParticipantUserId : conv.OwnerId;
        var recipientRoute = conv.OwnerId == userId ? "/portal/tenant/messages" : "/portal/owner/messages";

        _context.Notifications.Add(new Notification
        {
            UserId = recipientId,
            Title = $"New Chat Message from {sender?.FullName ?? "StaySpace User"}",
            Message = sanitizedBody.Length > 100 ? sanitizedBody[..100] + "..." : sanitizedBody,
            Category = "Booking",
            TargetUrl = recipientRoute,
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);

        return new ChatMessageDto
        {
            Id = msg.Id,
            ConversationId = msg.ConversationId,
            SenderId = msg.SenderId,
            SenderName = sender?.FullName ?? "You",
            IsMine = true,
            Body = msg.Body,
            ContainsMaskedContact = msg.ContainsMaskedContact,
            AttachmentUrl = msg.AttachmentUrl,
            SentAt = msg.SentAt,
            IsRead = false
        };
    }

    public static string MaskPhonesInText(string text) =>
        BangladeshPhoneRegex().Replace(text, match => MaskPhoneNumber(match.Value));

    public static string MaskPhoneNumber(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
            return "017XX-XXX-XXX";

        var digits = new string(phone.Where(char.IsDigit).ToArray());
        if (digits.Length >= 11)
        {
            var tail = digits[^2..];
            var head = digits.StartsWith("880") && digits.Length >= 13 ? digits[2..5] : digits[..3];
            return $"{head}XX-XXX-X{tail}";
        }
        return "017XX-XXX-XXX";
    }
}
