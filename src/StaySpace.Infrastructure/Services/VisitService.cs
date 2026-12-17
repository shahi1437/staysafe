using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class VisitService : IVisitService
{
    private const int MaxFutureSlots = 40;
    private readonly StaySpaceDbContext _context;

    public VisitService(StaySpaceDbContext context) => _context = context;

    public Task<List<VisitSlotDto>> GetOpenSlotsAsync(Guid propertyId, Guid? viewerId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        return LoadAsync(_context.VisitSlots.Where(s => s.PropertyId == propertyId && s.StartsAt > now &&
            (s.Status == "Open" || (s.Status == "Booked" && viewerId != null && s.BookedByUserId == viewerId))), viewerId, false, ct);
    }

    public Task<List<VisitSlotDto>> GetOwnerSlotsAsync(Guid ownerId, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddDays(-7);
        return LoadAsync(_context.VisitSlots.Where(s => s.OwnerId == ownerId && s.StartsAt > since && s.Status != "Cancelled"), ownerId, true, ct);
    }

    public Task<List<VisitSlotDto>> GetMyVisitsAsync(Guid userId, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddDays(-7);
        return LoadAsync(_context.VisitSlots.Where(s => s.BookedByUserId == userId && s.StartsAt > since && s.Status == "Booked"), userId, false, ct);
    }

    public async Task<VisitSlotDto> CreateSlotAsync(Guid ownerId, CreateVisitSlotDto dto, CancellationToken ct = default)
    {
        var ownsProperty = await _context.Properties.AnyAsync(p => p.Id == dto.PropertyId && p.OwnerId == ownerId && !p.IsDeleted, ct);
        if (!ownsProperty)
            throw new NotFoundException("Property not found in your listings.");

        var now = DateTime.UtcNow;
        var start = Text.AsUtc(dto.StartsAt);
        if (start <= now || start > now.AddDays(60))
            throw new ValidationException("Please pick a time within the next 60 days.");
        if (dto.DurationMinutes is < 15 or > 120)
            throw new ValidationException("A visit can last from 15 minutes to 2 hours.");

        var upcoming = await _context.VisitSlots.AsNoTracking()
            .Where(s => s.PropertyId == dto.PropertyId && s.StartsAt > now && s.Status != "Cancelled")
            .ToListAsync(ct);
        if (upcoming.Count >= MaxFutureSlots)
            throw new ValidationException("This property already has the maximum number of upcoming slots.");

        var end = start.AddMinutes(dto.DurationMinutes);
        if (upcoming.Any(s => Text.AsUtc(s.StartsAt) < end && start < Text.AsUtc(s.StartsAt).AddMinutes(s.DurationMinutes)))
            throw new ValidationException("This time overlaps another slot for the same property.");

        var slot = new VisitSlot { PropertyId = dto.PropertyId, OwnerId = ownerId, StartsAt = start, DurationMinutes = dto.DurationMinutes };
        _context.VisitSlots.Add(slot);
        await _context.SaveChangesAsync(ct);
        return await LoadOneAsync(slot.Id, ownerId, true, ct);
    }

    public async Task<VisitSlotDto> BookAsync(Guid userId, Guid slotId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var slot = await _context.VisitSlots.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == slotId && s.Status == "Open" && s.StartsAt > now, ct)
            ?? throw new ValidationException("This slot has just been taken. Please pick another time.");
        if (slot.OwnerId == userId)
            throw new ValidationException("You cannot book a visit to your own property.");
        if (await _context.VisitSlots.AnyAsync(s => s.PropertyId == slot.PropertyId && s.BookedByUserId == userId && s.Status == "Booked" && s.StartsAt > now, ct))
            throw new ValidationException("You already have an upcoming visit to this property.");

        // The status check inside the update keeps two people from taking the same slot.
        var taken = await _context.VisitSlots
            .Where(s => s.Id == slotId && s.Status == "Open")
            .ExecuteUpdateAsync(set => set
                .SetProperty(s => s.Status, "Booked")
                .SetProperty(s => s.BookedByUserId, userId)
                .SetProperty(s => s.BookedAt, now)
                .SetProperty(s => s.UpdatedAt, now), ct);
        if (taken == 0)
            throw new ValidationException("This slot has just been taken. Please pick another time.");

        var visitor = await _context.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync(ct);
        Notify(slot.OwnerId, "নতুন ভিজিট বুকিং / Visit booked", $"{visitor} booked a visit on {DhakaTime(slot.StartsAt)}.", "/portal/owner/visits");
        await _context.SaveChangesAsync(ct);
        return await LoadOneAsync(slotId, userId, false, ct);
    }

    public async Task CancelAsync(Guid userId, Guid slotId, CancellationToken ct = default)
    {
        var slot = await _context.VisitSlots
            .FirstOrDefaultAsync(s => s.Id == slotId && s.Status != "Cancelled" && (s.OwnerId == userId || s.BookedByUserId == userId), ct)
            ?? throw new NotFoundException("Visit not found.");

        if (slot.OwnerId == userId)
        {
            if (slot.BookedByUserId is { } visitorId)
                Notify(visitorId, "ভিজিট বাতিল / Visit cancelled", $"The owner cancelled the visit on {DhakaTime(slot.StartsAt)}.", "/visits");
            slot.Status = "Cancelled";
        }
        else
        {
            Notify(slot.OwnerId, "ভিজিট বাতিল / Visit cancelled", $"The visitor cancelled the visit on {DhakaTime(slot.StartsAt)}.", "/portal/owner/visits");
            slot.Status = "Open";
            slot.BookedByUserId = null;
            slot.BookedAt = null;
        }
        slot.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
    }

    private async Task<VisitSlotDto> LoadOneAsync(Guid slotId, Guid viewerId, bool asOwner, CancellationToken ct) =>
        (await LoadAsync(_context.VisitSlots.Where(s => s.Id == slotId), viewerId, asOwner, ct)).Single();

    private async Task<List<VisitSlotDto>> LoadAsync(IQueryable<VisitSlot> slots, Guid? viewerId, bool asOwner, CancellationToken ct)
    {
        var rows = await (from s in slots.AsNoTracking()
                          join p in _context.Properties.AsNoTracking() on s.PropertyId equals p.Id
                          join u in _context.Users.AsNoTracking() on s.BookedByUserId equals (Guid?)u.Id into visitors
                          from visitor in visitors.DefaultIfEmpty()
                          where !s.IsDeleted
                          orderby s.StartsAt
                          select new { Slot = s, p.Title, p.Address, p.Area, p.City, VisitorName = visitor == null ? null : visitor.FullName })
            .Take(200)
            .ToListAsync(ct);

        return rows.Select(r => new VisitSlotDto
        {
            Id = r.Slot.Id,
            PropertyId = r.Slot.PropertyId,
            PropertyTitle = r.Title,
            PropertyAddress = $"{r.Address}, {r.Area}, {r.City}",
            StartsAt = Text.AsUtc(r.Slot.StartsAt),
            DurationMinutes = r.Slot.DurationMinutes,
            Status = r.Slot.Status,
            VisitorName = asOwner ? r.VisitorName : null,
            IsMine = viewerId != null && r.Slot.BookedByUserId == viewerId,
            MeetCode = r.Slot.Status == "Booked" && (asOwner || (viewerId != null && r.Slot.BookedByUserId == viewerId)) ? MeetCode(r.Slot) : null
        }).ToList();
    }

    /// <summary>
    /// Four digits that only the owner and the visitor of this booking see. The slot's id is public,
    /// the visitor's id and the moment of booking are not.
    /// </summary>
    private static string MeetCode(VisitSlot slot)
    {
        var moment = slot.BookedAt is { } at ? new DateTimeOffset(Text.AsUtc(at)).ToUnixTimeSeconds() : 0;
        var hash = System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"{slot.Id:N}{slot.BookedByUserId:N}{moment}"));
        return (BitConverter.ToUInt32(hash) % 10000).ToString("0000", System.Globalization.CultureInfo.InvariantCulture);
    }

    private static string DhakaTime(DateTime value) =>
        Text.AsUtc(value).AddHours(6).ToString("dd MMM yyyy, h:mm tt", System.Globalization.CultureInfo.InvariantCulture);

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification { UserId = userId, Title = title, Message = message, Category = "Booking", TargetUrl = url });
}
