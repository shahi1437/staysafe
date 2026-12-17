using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class BookingService : IBookingService
{
    private const int MaxPendingPerSeeker = 5;
    public static readonly TimeSpan PendingLifetime = TimeSpan.FromDays(3);

    private readonly StaySpaceDbContext _context;

    public BookingService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<Guid> CreateBookingRequestAsync(Guid seekerId, CreateBookingDto dto, CancellationToken ct = default)
    {
        var applicant = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == seekerId && !u.IsDeleted, ct);

        if (applicant == null)
            throw new NotFoundException("Applicant user account not found.");

        if (applicant.Role is not (UserRole.Seeker or UserRole.Tenant))
            throw new ValidationException("Only Seeker or Tenant accounts can submit booking requests. Property Owners, Police Officers, and Admins cannot book properties.");

        await using var transaction = await _context.Database.BeginTransactionAsync(ct);

        var property = await _context.Properties
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct);

        if (property == null)
            throw new NotFoundException("Property not found.");

        if (!property.IsApproved || !property.IsActive)
            throw new ValidationException("Property is not currently approved or active for booking.");

        if (property.OwnerId == seekerId)
            throw new ValidationException("Property owners cannot submit booking requests for their own listing.");

        // Everyone who tries the demo shares one account, so it may not hold somebody's real home.
        if (applicant.Email.EndsWith(DemoAccountService.EmailDomain, StringComparison.OrdinalIgnoreCase)
            && !await _context.Users.AnyAsync(u => u.Id == property.OwnerId && u.Email.EndsWith(DemoAccountService.EmailDomain), ct))
            throw new ValidationException("The demo account cannot book real homes. Please create your own free account.");

        // A request holds the home until the owner answers, so one person may not hold many at once.
        if (await _context.Bookings.CountAsync(b => b.SeekerId == seekerId && b.Status == BookingStatus.Pending && !b.IsDeleted, ct) >= MaxPendingPerSeeker)
            throw new ValidationException($"You already have {MaxPendingPerSeeker} booking requests waiting for an answer. Please cancel one first.");

        await PickUnitAsync(seekerId, property, dto, ct);

        // Prevent duplicate active applications from same user for the same target
        bool hasDuplicate = await _context.Bookings.AnyAsync(b =>
            b.SeekerId == seekerId &&
            b.PropertyId == dto.PropertyId &&
            b.SeatId == dto.SeatId &&
            (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Approved) &&
            !b.IsDeleted, ct);

        if (hasDuplicate)
            throw new ValidationException("You already have an active booking request for this accommodation unit.");

        decimal rent = property.BaseRent;

        if (dto.SeatId.HasValue)
        {
            var seat = await _context.Seats
                .Include(s => s.Room)
                .FirstOrDefaultAsync(s => s.Id == dto.SeatId.Value && !s.IsDeleted, ct);

            if (seat == null || seat.Room.PropertyId != dto.PropertyId)
                throw new ValidationException("Selected seat does not belong to this property.");

            if (seat.Status != SeatStatus.Available)
                throw new ValidationException($"Selected seat '{seat.SeatLabel}' is currently {seat.Status} and unavailable.");

            rent = seat.SeatRent;
            // The status check inside the update keeps two people from taking the same seat at the same moment.
            var taken = await _context.Seats
                .Where(s => s.Id == seat.Id && s.Status == SeatStatus.Available)
                .ExecuteUpdateAsync(set => set.SetProperty(s => s.Status, SeatStatus.Reserved), ct);
            if (taken == 0)
                throw new ValidationException("Someone else has just requested this unit. Please choose another one.");
            seat.Status = SeatStatus.Reserved;
            seat.UpdatedAt = DateTime.UtcNow;
        }
        else if (dto.RoomId.HasValue)
        {
            var roomExists = await _context.Rooms
                .AnyAsync(r => r.Id == dto.RoomId.Value && r.PropertyId == dto.PropertyId && !r.IsDeleted, ct);

            if (!roomExists)
                throw new ValidationException("Selected room does not belong to this property.");
        }

        var booking = new Booking
        {
            SeekerId = seekerId,
            PropertyId = dto.PropertyId,
            RoomId = dto.RoomId,
            SeatId = dto.SeatId,
            MoveInDate = DateTime.SpecifyKind(dto.MoveInDate, DateTimeKind.Utc),
            BookingFee = Math.Min(2000, rent * 0.3m),
            MonthlyRent = rent,
            Notes = dto.Notes,
            Status = BookingStatus.Pending
        };

        _context.Bookings.Add(booking);
        if (property.RentalTarget == RentalTarget.WholeFlat)
            await Tenancies.HoldWholeFlatAsync(_context, property.Id, ct);

        Notify(property.OwnerId, "New Booking Request",
            $"{applicant.FullName} asked to book {property.Title} from {booking.MoveInDate:dd MMM yyyy}.", "/portal/owner/bookings");
        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return booking.Id;
    }

    /// <summary>
    /// The "Book" button on a flat or a single room sends no seat, so nothing used to be held and several people
    /// could book the same home. Here such a request is tied to the actual unit.
    /// </summary>
    private async Task PickUnitAsync(Guid seekerId, Property property, CreateBookingDto dto, CancellationToken ct)
    {
        if (property.RentalTarget == RentalTarget.PerSeat) return;

        if (await _context.Bookings.AnyAsync(b => b.SeekerId == seekerId && b.PropertyId == property.Id && !b.IsDeleted
                && (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Approved), ct))
            throw new ValidationException("You already have an active booking request for this accommodation unit.");

        if (property.RentalTarget == RentalTarget.WholeFlat)
        {
            var taken = await Tenancies.HasOtherActiveBookingAsync(_context, property.Id, new List<Guid>(), false, ct)
                        || await Tenancies.ActiveHistories(_context).AnyAsync(h => h.PropertyId == property.Id, ct)
                        || await _context.Seats.AnyAsync(s => s.Room.PropertyId == property.Id && s.Status == SeatStatus.Occupied && !s.IsDeleted, ct);
            if (taken)
                throw new ValidationException("This home is already booked or rented. Please choose another one.");
        }

        if (dto.SeatId.HasValue) return;

        var units = await _context.Seats
            .Where(s => s.Room.PropertyId == property.Id && !s.IsDeleted)
            .OrderBy(s => s.Room.RoomNumber)
            .Select(s => new { s.Id, s.RoomId, s.Status })
            .ToListAsync(ct);
        if (units.Count == 0) return;

        var free = units.Where(u => u.Status == SeatStatus.Available).ToList();
        var unit = free.FirstOrDefault(u => u.RoomId == dto.RoomId) ?? free.FirstOrDefault()
            ?? throw new ValidationException("No room is free in this property right now.");
        dto.SeatId = unit.Id;
        dto.RoomId = unit.RoomId;
    }

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification
        {
            UserId = userId,
            Title = title,
            Message = message,
            Category = "Booking",
            TargetUrl = url,
            IsRead = false
        });

    public async Task<List<BookingSummaryDto>> GetTenantBookingsAsync(Guid tenantId, CancellationToken ct = default)
    {
        return await _context.Bookings
            .AsNoTracking()
            .Where(b => b.SeekerId == tenantId && !b.IsDeleted)
            .Include(b => b.Property)
            .Include(b => b.Room)
            .Include(b => b.Seat)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookingSummaryDto
            {
                Id = b.Id,
                SeekerId = b.SeekerId,
                PropertyId = b.PropertyId,
                PropertyTitle = b.Property.Title,
                PropertyArea = b.Property.Area,
                CoverImageUrl = b.Property.CoverImageUrl,
                RoomId = b.RoomId,
                RoomNumber = b.Room != null ? b.Room.RoomNumber : null,
                SeatId = b.SeatId,
                SeatLabel = b.Seat != null ? b.Seat.SeatLabel : null,
                MoveInDate = b.MoveInDate,
                Status = b.Status,
                BookingFee = b.BookingFee,
                IsDepositPaid = b.IsDepositPaid,
                DepositTransactionId = b.DepositTransactionId,
                MonthlyRent = b.MonthlyRent,
                CreatedAt = b.CreatedAt
            })
            .ToListAsync(ct);
    }

    public async Task<List<BookingSummaryDto>> GetOwnerBookingsAsync(Guid ownerId, CancellationToken ct = default)
    {
        return await _context.Bookings
            .AsNoTracking()
            .Where(b => b.Property.OwnerId == ownerId && !b.IsDeleted)
            .Include(b => b.Seeker)
            .Include(b => b.Property)
            .Include(b => b.Room)
            .Include(b => b.Seat)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookingSummaryDto
            {
                Id = b.Id,
                SeekerId = b.SeekerId,
                ApplicantName = b.Seeker.FullName,
                ApplicantPhone = b.Seeker.Phone,
                ApplicantEmail = b.Seeker.Email,
                PropertyId = b.PropertyId,
                PropertyTitle = b.Property.Title,
                PropertyArea = b.Property.Area,
                CoverImageUrl = b.Property.CoverImageUrl,
                RoomId = b.RoomId,
                RoomNumber = b.Room != null ? b.Room.RoomNumber : null,
                SeatId = b.SeatId,
                SeatLabel = b.Seat != null ? b.Seat.SeatLabel : null,
                MoveInDate = b.MoveInDate,
                Status = b.Status,
                BookingFee = b.BookingFee,
                IsDepositPaid = b.IsDepositPaid,
                DepositTransactionId = b.DepositTransactionId,
                MonthlyRent = b.MonthlyRent,
                CreatedAt = b.CreatedAt
            })
            .ToListAsync(ct);
    }

    public async Task<bool> UpdateBookingStatusAsync(Guid bookingId, Guid actorId, BookingStatus newStatus, bool isAdmin = false, CancellationToken ct = default)
    {
        var booking = await _context.Bookings
            .Include(b => b.Property)
            .Include(b => b.Seat)
            .FirstOrDefaultAsync(b => b.Id == bookingId && !b.IsDeleted, ct);

        if (booking == null) return false;

        var isOwner = booking.Property.OwnerId == actorId;
        var isApplicantCancelling = booking.SeekerId == actorId && newStatus == BookingStatus.Cancelled;

        if (!isAdmin && !isOwner && !isApplicantCancelling)
            return false;

        if (newStatus is not (BookingStatus.Approved or BookingStatus.Rejected or BookingStatus.Cancelled or BookingStatus.CheckedIn))
            throw new ValidationException("A booking can only be approved, rejected or cancelled.");

        // Validate legal booking state transitions
        if (booking.Status == BookingStatus.CheckedIn)
            throw new ValidationException("Cannot change status of an already checked-in tenancy.");

        if (booking.Status is BookingStatus.Cancelled or BookingStatus.Rejected or BookingStatus.Completed)
            throw new ValidationException($"Booking is already {booking.Status} and cannot be modified.");

        if (newStatus == BookingStatus.CheckedIn)
            throw new ValidationException("Use the dedicated check-in action to check in a tenant.");

        if (isApplicantCancelling && booking.Status != BookingStatus.Pending && booking.Status != BookingStatus.Approved)
            throw new ValidationException("Only pending or approved bookings can be cancelled.");

        if (newStatus == BookingStatus.Approved)
            await EnsureWholeFlatIsFreeAsync(booking, ct);

        var changed = booking.Status != newStatus;
        booking.Status = newStatus;
        booking.UpdatedAt = DateTime.UtcNow;

        if (newStatus == BookingStatus.Rejected || newStatus == BookingStatus.Cancelled)
        {
            if (booking.Seat != null && booking.Seat.Status == SeatStatus.Reserved)
            {
                booking.Seat.Status = SeatStatus.Available;
                booking.Seat.UpdatedAt = DateTime.UtcNow;
            }
            await Tenancies.ReleaseWholeFlatAsync(_context, booking.PropertyId, new List<Guid> { booking.Id }, ct);
        }

        if (changed)
        {
            if (isApplicantCancelling)
                Notify(booking.Property.OwnerId, "Booking Request Cancelled",
                    $"The applicant cancelled the booking request for {booking.Property.Title}.", "/portal/owner/bookings");
            else
                Notify(booking.SeekerId, $"Booking {newStatus}",
                    $"Your booking request for {booking.Property.Title} was {newStatus.ToString().ToLowerInvariant()}.", "/portal/tenant/bookings");
        }

        await _context.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>Frees homes held by requests that the owner never answered. A paid request is left for a person to decide.</summary>
    public async Task<int> ExpireUnansweredRequestsAsync(CancellationToken ct = default)
    {
        var limit = DateTime.UtcNow - PendingLifetime;
        var ids = await _context.Bookings.AsNoTracking()
            .Where(b => b.Status == BookingStatus.Pending && !b.IsDepositPaid && !b.IsDeleted && b.CreatedAt < limit)
            .OrderBy(b => b.CreatedAt)
            .Select(b => b.Id)
            .Take(200)
            .ToListAsync(ct);
        foreach (var id in ids)
            await UpdateBookingStatusAsync(id, Guid.Empty, BookingStatus.Cancelled, true, ct);
        return ids.Count;
    }

    private async Task EnsureWholeFlatIsFreeAsync(Booking booking, CancellationToken ct)
    {
        if (booking.Property.RentalTarget == RentalTarget.WholeFlat
            && await Tenancies.HasOtherActiveBookingAsync(_context, booking.PropertyId, new List<Guid> { booking.Id }, true, ct))
            throw new ValidationException("Another booking is already approved or living in this whole flat.");
    }

    public async Task<bool> CheckInTenantAsync(Guid bookingId, Guid ownerId, CancellationToken ct = default)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(ct);

        var booking = await _context.Bookings
            .Include(b => b.Property)
            .Include(b => b.Room)
            .Include(b => b.Seat)
                .ThenInclude(s => s!.Room)
            .Include(b => b.Seeker)
                .ThenInclude(u => u.TenantProfile)
            .FirstOrDefaultAsync(b => b.Id == bookingId && b.Property.OwnerId == ownerId && !b.IsDeleted, ct);

        if (booking == null) return false;

        if (booking.Status != BookingStatus.Approved)
            throw new ValidationException($"Booking must be Approved before check-in (current status: {booking.Status}).");

        // Duplicate check-in protection
        bool agreementExists = await _context.RentalAgreements.AnyAsync(a => a.BookingId == booking.Id && !a.IsDeleted, ct);
        if (agreementExists)
            throw new ValidationException("A rental agreement already exists for this booking.");

        if (booking.Seat != null && booking.Seat.Status == SeatStatus.Occupied && booking.Seat.CurrentTenantId != booking.SeekerId)
            throw new ValidationException("Target seat is already occupied by another tenant.");
        await EnsureWholeFlatIsFreeAsync(booking, ct);

        booking.Status = BookingStatus.CheckedIn;
        booking.UpdatedAt = DateTime.UtcNow;

        if (booking.Seeker.Role == UserRole.Seeker)
        {
            booking.Seeker.Role = UserRole.Tenant;
        }

        if (booking.Seat != null)
        {
            booking.Seat.Status = SeatStatus.Occupied;
            booking.Seat.CurrentTenantId = booking.SeekerId;
            booking.Seat.UpdatedAt = DateTime.UtcNow;
        }

        var moveInUtc = DateTime.SpecifyKind(booking.MoveInDate, DateTimeKind.Utc);
        // Generate Agreement pending explicit Tenant consent (Owner initiates/signs first)
        var agreement = new RentalAgreement
        {
            BookingId = booking.Id,
            TenantId = booking.SeekerId,
            OwnerId = ownerId,
            AgreementNumber = $"AGR-{DateTime.UtcNow.Year}-{booking.Id.ToString()[..6].ToUpper()}",
            MonthlyRent = booking.MonthlyRent,
            SecurityDeposit = booking.MonthlyRent * 1.5m,
            StartDate = moveInUtc,
            EndDate = moveInUtc.AddYears(1),
            IsSignedByOwner = true,
            OwnerSignedAt = DateTime.UtcNow,
            IsSignedByTenant = false,
            IsSigned = false,
            SignedAt = null,
            TermsAndConditions = "1. Rent payable by the 5th of every month. 2. 30 days prior vacating notice required. 3. Security deposit refundable upon move-out clearance inspection."
        };
        _context.RentalAgreements.Add(agreement);

        bool monthInvoiceExists = await _context.Invoices.AnyAsync(i =>
            i.TenantId == booking.SeekerId &&
            i.PropertyId == booking.PropertyId &&
            i.Month == moveInUtc.Month &&
            i.Year == moveInUtc.Year &&
            !i.IsDeleted, ct);

        if (!monthInvoiceExists)
        {
            var invoice = new Invoice
            {
                TenantId = booking.SeekerId,
                PropertyId = booking.PropertyId,
                Month = moveInUtc.Month,
                Year = moveInUtc.Year,
                RentAmount = booking.MonthlyRent,
                UtilityAmount = 0m,
                PreviousDue = 0m, // earlier unpaid bills stay payable on their own
                TotalAmount = booking.MonthlyRent,
                Status = InvoiceStatus.Pending,
                DueDate = moveInUtc.AddDays(5)
            };
            _context.Invoices.Add(invoice);
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = booking.Property.Owner?.Email ?? ownerId.ToString(),
            Action = "TENANT_CHECKIN",
            TargetType = "Booking",
            TargetId = booking.Id.ToString(),
            Details = $"Checked in tenant {booking.Seeker.FullName} to {booking.Property.Title}; generated agreement {agreement.AgreementNumber}."
        });

        var hasActiveHistory = await _context.TenantOccupancyHistories.AnyAsync(h =>
            h.TenantUserId == booking.SeekerId &&
            h.PropertyId == booking.PropertyId &&
            h.SeatId == booking.SeatId &&
            h.Status == "Active" &&
            !h.IsDeleted, ct);

        if (!hasActiveHistory)
        {
            _context.TenantOccupancyHistories.Add(new TenantOccupancyHistory
            {
                PropertyId = booking.PropertyId,
                RoomId = booking.RoomId ?? booking.Seat?.RoomId,
                SeatId = booking.SeatId,
                RoomNumber = booking.Room?.RoomNumber ?? booking.Seat?.Room?.RoomNumber,
                SeatLabel = booking.Seat?.SeatLabel,
                TenantUserId = booking.SeekerId,
                TenantFullName = booking.Seeker.FullName,
                TenantPhone = booking.Seeker.Phone,
                TenantEmail = booking.Seeker.Email,
                TenantNidNumber = booking.Seeker.TenantProfile?.NidNumber ?? "NID-PENDING",
                PermanentAddress = booking.Seeker.TenantProfile?.PermanentAddress,
                EmergencyContactPhone = booking.Seeker.TenantProfile?.EmergencyContactPhone,
                MonthlyRent = booking.MonthlyRent,
                MoveInDate = moveInUtc,
                Status = "Active",
                Notes = $"Checked in via Booking {agreement.AgreementNumber}"
            });
        }

        Notify(booking.SeekerId, "You Are Checked In",
            $"Your stay at {booking.Property.Title} has started. Please read and sign your rental agreement.", "/portal/tenant/agreement");

        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
    }
}
