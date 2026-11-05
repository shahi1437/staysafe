using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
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
        var property = await _context.Properties.FindAsync(new object[] { dto.PropertyId }, ct);
        if (property == null) throw new InvalidOperationException("Property not found.");

        decimal rent = property.BaseRent;
        if (dto.SeatId.HasValue)
        {
            var seat = await _context.Seats.FindAsync(new object[] { dto.SeatId.Value }, ct);
            if (seat != null) rent = seat.SeatRent;
        }

        var booking = new Booking
        {
            SeekerId = seekerId,
            PropertyId = dto.PropertyId,
            RoomId = dto.RoomId,
            SeatId = dto.SeatId,
            MoveInDate = dto.MoveInDate,
            BookingFee = Math.Min(2000, rent * 0.3m),
            MonthlyRent = rent,
            Notes = dto.Notes,
            Status = BookingStatus.Pending
        };

        if (dto.SeatId.HasValue)
        {
            var seat = await _context.Seats.FindAsync(new object[] { dto.SeatId.Value }, ct);
            if (seat != null && seat.Status == SeatStatus.Available)
            {
                seat.Status = SeatStatus.Reserved;
            }
        }

        _context.Bookings.Add(booking);
        await _context.SaveChangesAsync(ct);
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
                MonthlyRent = b.MonthlyRent,
                CreatedAt = b.CreatedAt
            })
            .ToListAsync(ct);
    }

    public async Task<bool> UpdateBookingStatusAsync(Guid bookingId, Guid ownerId, BookingStatus newStatus, CancellationToken ct = default)
    {
        var booking = await _context.Bookings
            .Include(b => b.Property)
            .Include(b => b.Seat)
            .FirstOrDefaultAsync(b => b.Id == bookingId && b.Property.OwnerId == ownerId, ct);

        if (booking == null) return false;

        booking.Status = newStatus;
        booking.UpdatedAt = DateTime.UtcNow;

        if (newStatus == BookingStatus.Rejected || newStatus == BookingStatus.Cancelled)
        {
            if (booking.Seat != null && booking.Seat.Status == SeatStatus.Reserved)
            {
                booking.Seat.Status = SeatStatus.Available;
            }
        }

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> CheckInTenantAsync(Guid bookingId, Guid ownerId, CancellationToken ct = default)
    {
        var booking = await _context.Bookings
            .Include(b => b.Property)
            .Include(b => b.Seat)
            .Include(b => b.Seeker)
            .FirstOrDefaultAsync(b => b.Id == bookingId && b.Property.OwnerId == ownerId, ct);

        if (booking == null) return false;

        booking.Status = BookingStatus.CheckedIn;
        booking.UpdatedAt = DateTime.UtcNow;

        // Upgrade seeker to tenant role if not already
        if (booking.Seeker.Role == UserRole.Seeker)
        {
            booking.Seeker.Role = UserRole.Tenant;
        }

        // Occupy seat
        if (booking.Seat != null)
        {
            booking.Seat.Status = SeatStatus.Occupied;
            booking.Seat.CurrentTenantId = booking.SeekerId;
        }

        // Generate Digital Tenancy Agreement
        var agreement = new RentalAgreement
        {
            BookingId = booking.Id,
            TenantId = booking.SeekerId,
            OwnerId = ownerId,
            AgreementNumber = $"AGR-{DateTime.UtcNow.Year}-{booking.Id.ToString()[..6].ToUpper()}",
            MonthlyRent = booking.MonthlyRent,
            SecurityDeposit = booking.MonthlyRent * 1.5m,
            StartDate = booking.MoveInDate,
            EndDate = booking.MoveInDate.AddYears(1),
            IsSigned = true,
            SignedAt = DateTime.UtcNow,
            TermsAndConditions = "1. Rent payable by 5th of every month. 2. 30 days vacating notice. 3. Deposit refundable on move-out inspection."
        };
        _context.RentalAgreements.Add(agreement);

        // Generate Initial Month's Rent Invoice
        var invoice = new Invoice
        {
            TenantId = booking.SeekerId,
            PropertyId = booking.PropertyId,
            Month = booking.MoveInDate.Month,
            Year = booking.MoveInDate.Year,
            RentAmount = booking.MonthlyRent,
            UtilityAmount = 500,
            PreviousDue = 0,
            TotalAmount = booking.MonthlyRent + 500,
            Status = InvoiceStatus.Pending,
            DueDate = booking.MoveInDate.AddDays(5)
        };
        _context.Invoices.Add(invoice);

        await _context.SaveChangesAsync(ct);
        return true;
    }
}

