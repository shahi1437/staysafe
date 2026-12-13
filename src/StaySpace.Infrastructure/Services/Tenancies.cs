using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// A tenancy is recorded in three places (seat, booking, residency history).
/// Everything that asks "who lives here?" or ends a tenancy goes through here so the three never disagree.
/// </summary>
internal static class Tenancies
{
    /// <summary>
    /// Checked-in bookings whose tenant has not left. Older move-outs left the booking as CheckedIn,
    /// so a later completed move-out also counts as having left.
    /// </summary>
    public static IQueryable<Booking> ActiveBookings(StaySpaceDbContext db) =>
        db.Bookings.Where(b => b.Status == BookingStatus.CheckedIn && !b.IsDeleted
            && !db.VacateNotices.Any(v => !v.IsDeleted && v.Status == "Completed"
                && v.TenantId == b.SeekerId && v.PropertyId == b.PropertyId
                && (v.SeatId == null || b.SeatId == null || v.SeatId == b.SeatId)
                && v.UpdatedAt > (b.UpdatedAt ?? b.CreatedAt))
            && !db.TenantOccupancyHistories.Any(h => !h.IsDeleted && h.Status == "CheckedOut"
                && h.TenantUserId == b.SeekerId && h.PropertyId == b.PropertyId
                && (h.SeatId == null || b.SeatId == null || h.SeatId == b.SeatId)
                && h.UpdatedAt > (b.UpdatedAt ?? b.CreatedAt)));

    public static IQueryable<TenantOccupancyHistory> ActiveHistories(StaySpaceDbContext db) =>
        db.TenantOccupancyHistories.Where(h => h.Status == "Active" && !h.IsDeleted
            && !db.VacateNotices.Any(v => !v.IsDeleted && v.Status == "Completed"
                && v.TenantId == h.TenantUserId && v.PropertyId == h.PropertyId
                && (v.SeatId == null || h.SeatId == null || v.SeatId == h.SeatId)
                && v.UpdatedAt > h.CreatedAt));

    /// <summary>Frees the seat and closes the booking and residency history together. The caller saves.</summary>
    public static async Task EndAsync(StaySpaceDbContext db, Guid tenantId, Guid propertyId, Guid? seatId, DateTime movedOutAt, CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        var seats = await db.Seats
            .Where(s => s.CurrentTenantId == tenantId && s.Status == SeatStatus.Occupied && s.Room.PropertyId == propertyId
                && (seatId == null || s.Id == seatId))
            .ToListAsync(ct);
        foreach (var seat in seats)
        {
            seat.Status = SeatStatus.Available;
            seat.CurrentTenantId = null;
            seat.UpdatedAt = now;
        }

        var bookings = await db.Bookings
            .Where(b => b.SeekerId == tenantId && b.PropertyId == propertyId && b.Status == BookingStatus.CheckedIn && !b.IsDeleted
                && (seatId == null || b.SeatId == null || b.SeatId == seatId))
            .ToListAsync(ct);
        foreach (var booking in bookings)
        {
            booking.Status = BookingStatus.Completed;
            booking.UpdatedAt = now;
        }

        var histories = await db.TenantOccupancyHistories
            .Where(h => h.TenantUserId == tenantId && h.PropertyId == propertyId && h.Status == "Active" && !h.IsDeleted
                && (seatId == null || h.SeatId == null || h.SeatId == seatId))
            .ToListAsync(ct);
        foreach (var history in histories)
        {
            history.Status = "CheckedOut";
            history.MoveOutDate = movedOutAt;
            history.UpdatedAt = now;
        }

        await ReleaseWholeFlatAsync(db, propertyId, bookings.Select(b => b.Id).ToList(), ct);
    }

    /// <summary>A whole flat is one home: once someone asks for it, its other rooms are not on offer either.</summary>
    public static async Task HoldWholeFlatAsync(StaySpaceDbContext db, Guid propertyId, CancellationToken ct)
    {
        var free = await db.Seats
            .Where(s => s.Room.PropertyId == propertyId && s.Status == SeatStatus.Available && !s.IsDeleted)
            .ToListAsync(ct);
        foreach (var seat in free)
        {
            seat.Status = SeatStatus.Reserved;
            seat.UpdatedAt = DateTime.UtcNow;
        }
    }

    /// <summary>Puts the held rooms of a whole flat back on offer, unless another booking still needs them.</summary>
    public static async Task ReleaseWholeFlatAsync(StaySpaceDbContext db, Guid propertyId, List<Guid> closedBookingIds, CancellationToken ct)
    {
        if (!await db.Properties.AnyAsync(p => p.Id == propertyId && p.RentalTarget == RentalTarget.WholeFlat, ct))
            return;
        if (await HasOtherActiveBookingAsync(db, propertyId, closedBookingIds, false, ct))
            return;

        var held = await db.Seats
            .Where(s => s.Room.PropertyId == propertyId && s.Status == SeatStatus.Reserved && !s.IsDeleted)
            .ToListAsync(ct);
        foreach (var seat in held)
        {
            seat.Status = SeatStatus.Available;
            seat.UpdatedAt = DateTime.UtcNow;
        }
    }

    public static async Task<bool> HasOtherActiveBookingAsync(StaySpaceDbContext db, Guid propertyId, List<Guid> exceptIds, bool confirmedOnly, CancellationToken ct) =>
        await db.Bookings.AnyAsync(b => b.PropertyId == propertyId && !b.IsDeleted && !exceptIds.Contains(b.Id)
            && (b.Status == BookingStatus.Approved || (!confirmedOnly && b.Status == BookingStatus.Pending)), ct)
        || await ActiveBookings(db).AnyAsync(b => b.PropertyId == propertyId && !exceptIds.Contains(b.Id), ct);
}
