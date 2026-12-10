using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class BookingService : IBookingService
{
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

        // Prevent duplicate active applications from same user for the same target
        bool hasDuplicate = await _context.Bookings.AnyAsync(b =>
            b.SeekerId == seekerId &&
            b.PropertyId == dto.PropertyId &&
            b.SeatId == dto.SeatId &&
            (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Approved || b.Status == BookingStatus.CheckedIn) &&
            !b.IsDeleted, ct);

        if (hasDuplicate)
            throw new ValidationException("You already have an active booking request for this accommodation unit.");

        decimal rent = property.BaseRent;
        Guid? resolvedRoomId = dto.RoomId;

        if (dto.SeatId.HasValue)
        {
            var seatInfo = await _context.Seats
                .AsNoTracking()
                .Include(s => s.Room)
                .FirstOrDefaultAsync(s => s.Id == dto.SeatId.Value && !s.IsDeleted, ct);

            if (seatInfo == null || seatInfo.Room.PropertyId != dto.PropertyId ||
                (dto.RoomId.HasValue && seatInfo.RoomId != dto.RoomId.Value))
            {
                throw new ValidationException("Selected seat does not belong to this property or room.");
            }

            // Atomic conditional reservation prevents double-booking race conditions
            var now = DateTime.UtcNow;
            var reservedRows = await _context.Seats
                .Where(s => s.Id == dto.SeatId.Value &&
                            !s.IsDeleted &&
                            s.Status == SeatStatus.Available &&
                            s.Room.PropertyId == dto.PropertyId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.Status, SeatStatus.Reserved)
                    .SetProperty(s => s.UpdatedAt, now), ct);

            if (reservedRows == 0)
            {
                var latestStatus = await _context.Seats
                    .AsNoTracking()
                    .Where(s => s.Id == dto.SeatId.Value)
                    .Select(s => s.Status)
                    .FirstOrDefaultAsync(ct);
                throw new ValidationException($"Selected seat '{seatInfo.SeatLabel}' is currently {latestStatus} and unavailable.");
            }

            rent = seatInfo.SeatRent;
            resolvedRoomId = seatInfo.RoomId;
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
            RoomId = resolvedRoomId,
            SeatId = dto.SeatId,
            MoveInDate = DateTime.SpecifyKind(dto.MoveInDate, DateTimeKind.Utc),
            BookingFee = Math.Min(2000, rent * 0.3m),
            MonthlyRent = rent,
            Notes = dto.Notes,
            Status = BookingStatus.Pending
        };

        _context.Bookings.Add(booking);
        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return booking.Id;
    }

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
        await using var transaction = await _context.Database.BeginTransactionAsync(ct);

        var booking = await _context.Bookings
            .Include(b => b.Property)
            .Include(b => b.Seat)
            .FirstOrDefaultAsync(b => b.Id == bookingId && !b.IsDeleted, ct);

        if (booking == null) return false;

        var isOwner = booking.Property.OwnerId == actorId;
        var isApplicantCancelling = booking.SeekerId == actorId && newStatus == BookingStatus.Cancelled;

        if (!isAdmin && !isOwner && !isApplicantCancelling)
            return false;

        // Validate legal booking state transitions
        if (booking.Status == BookingStatus.CheckedIn)
            throw new ValidationException("Cannot change status of an already checked-in tenancy.");

        if (booking.Status == BookingStatus.Cancelled || booking.Status == BookingStatus.Rejected)
            throw new ValidationException($"Booking is already {booking.Status} and cannot be modified.");

        if (newStatus == BookingStatus.CheckedIn)
            throw new ValidationException("Use the dedicated check-in action to check in a tenant.");

        if (isApplicantCancelling && booking.Status != BookingStatus.Pending && booking.Status != BookingStatus.Approved)
            throw new ValidationException("Only pending or approved bookings can be cancelled.");

        booking.Status = newStatus;
        booking.UpdatedAt = DateTime.UtcNow;

        if ((newStatus == BookingStatus.Rejected || newStatus == BookingStatus.Cancelled) && booking.SeatId.HasValue)
        {
            var hasOtherActiveBooking = await _context.Bookings.AnyAsync(b =>
                b.Id != booking.Id &&
                b.SeatId == booking.SeatId &&
                (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Approved || b.Status == BookingStatus.CheckedIn) &&
                !b.IsDeleted, ct);

            if (!hasOtherActiveBooking && booking.Seat != null && booking.Seat.Status == SeatStatus.Reserved)
            {
                booking.Seat.Status = SeatStatus.Available;
                booking.Seat.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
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

        booking.Status = BookingStatus.CheckedIn;
        booking.UpdatedAt = DateTime.UtcNow;

        if (booking.Seeker.Role == UserRole.Seeker)
        {
            booking.Seeker.Role = UserRole.Tenant;
        }

        if (booking.Seat != null)
        {
            var now = DateTime.UtcNow;
            var occupiedRows = await _context.Seats
                .Where(s => s.Id == booking.Seat.Id &&
                            !s.IsDeleted &&
                            (s.Status != SeatStatus.Occupied || s.CurrentTenantId == booking.SeekerId))
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.Status, SeatStatus.Occupied)
                    .SetProperty(s => s.CurrentTenantId, booking.SeekerId)
                    .SetProperty(s => s.UpdatedAt, now), ct);

            if (occupiedRows == 0)
                throw new ValidationException("Target seat is already occupied by another tenant.");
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
            IsSignedByTenant = false,
            IsSigned = false,
            SignedAt = null,
            TermsAndConditions = "1. Rent payable by the 5th of every month. 2. 30 days prior vacating notice required. 3. Security deposit refundable upon move-out clearance inspection."
        };
        _context.RentalAgreements.Add(agreement);

        // Compute real previous due (usually 0 for brand-new move-in, or any carried arrears)
        var previousDue = await _context.Invoices
            .Where(i => i.TenantId == booking.SeekerId && i.PropertyId == booking.PropertyId &&
                        i.Status != InvoiceStatus.Paid && !i.IsDeleted)
            .SumAsync(i => (decimal?)i.TotalAmount, ct) ?? 0m;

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
                PreviousDue = previousDue,
                TotalAmount = booking.MonthlyRent + previousDue,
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

        await _context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
    }
}
