using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class BillingService : IBillingService
{
    private readonly StaySpaceDbContext _context;

    public BillingService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<List<InvoiceDto>> GetTenantInvoicesAsync(Guid tenantId, CancellationToken ct = default)
    {
        return await _context.Invoices
            .AsNoTracking()
            .Where(i => i.TenantId == tenantId && !i.IsDeleted)
            .Include(i => i.Property)
            .OrderByDescending(i => i.Year).ThenByDescending(i => i.Month)
            .Select(i => new InvoiceDto
            {
                Id = i.Id,
                TenantId = i.TenantId,
                PropertyTitle = i.Property.Title,
                Month = i.Month,
                Year = i.Year,
                RentAmount = i.RentAmount,
                UtilityAmount = i.UtilityAmount,
                PreviousDue = i.PreviousDue,
                TotalAmount = i.TotalAmount,
                Status = i.Status,
                DueDate = i.DueDate,
                PaidAt = i.PaidAt,
                PaymentMethod = i.PaymentMethod
            })
            .ToListAsync(ct);
    }

    public async Task<List<InvoiceDto>> GetOwnerInvoicesAsync(Guid ownerId, CancellationToken ct = default)
    {
        return await _context.Invoices
            .AsNoTracking()
            .Where(i => i.Property.OwnerId == ownerId && !i.IsDeleted)
            .Include(i => i.Tenant)
            .Include(i => i.Property)
            .OrderByDescending(i => i.Year).ThenByDescending(i => i.Month)
            .Select(i => new InvoiceDto
            {
                Id = i.Id,
                TenantId = i.TenantId,
                TenantName = i.Tenant.FullName,
                TenantPhone = i.Tenant.Phone,
                PropertyTitle = i.Property.Title,
                Month = i.Month,
                Year = i.Year,
                RentAmount = i.RentAmount,
                UtilityAmount = i.UtilityAmount,
                PreviousDue = i.PreviousDue,
                TotalAmount = i.TotalAmount,
                Status = i.Status,
                DueDate = i.DueDate,
                PaidAt = i.PaidAt,
                PaymentMethod = i.PaymentMethod
            })
            .ToListAsync(ct);
    }

    public async Task<bool> RecordCashPaymentAsync(Guid ownerId, RecordCashPaymentDto dto, CancellationToken ct = default)
    {
        var invoice = await _context.Invoices
            .Include(i => i.Property)
            .FirstOrDefaultAsync(i => i.Id == dto.InvoiceId && i.Property.OwnerId == ownerId, ct);

        if (invoice == null) return false;

        invoice.Status = InvoiceStatus.Paid;
        invoice.PaidAt = DateTime.UtcNow;
        invoice.PaymentMethod = PaymentMethod.Cash;
        invoice.UpdatedAt = DateTime.UtcNow;

        var payment = new Payment
        {
            InvoiceId = invoice.Id,
            PayerId = invoice.TenantId,
            Amount = dto.Amount,
            PaymentMethod = PaymentMethod.Cash,
            TransactionId = $"CASH-{DateTime.UtcNow:yyyyMMddHHmmss}",
            ReceiptNumber = $"REC-{DateTime.UtcNow.Year}-{invoice.Id.ToString()[..6].ToUpper()}",
            VerifiedByOwnerId = ownerId,
            PaidAt = DateTime.UtcNow
        };
        _context.Payments.Add(payment);

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> ProcessOnlinePaymentAsync(Guid tenantId, Guid invoiceId, PaymentMethod method, CancellationToken ct = default)
    {
        var invoice = await _context.Invoices.FirstOrDefaultAsync(i => i.Id == invoiceId && i.TenantId == tenantId, ct);
        if (invoice == null) return false;

        invoice.Status = InvoiceStatus.Paid;
        invoice.PaidAt = DateTime.UtcNow;
        invoice.PaymentMethod = method;
        invoice.UpdatedAt = DateTime.UtcNow;

        var payment = new Payment
        {
            InvoiceId = invoice.Id,
            PayerId = tenantId,
            Amount = invoice.TotalAmount,
            PaymentMethod = method,
            TransactionId = $"TXN-{Guid.NewGuid().ToString()[..8].ToUpper()}",
            ReceiptNumber = $"REC-{DateTime.UtcNow.Year}-{invoice.Id.ToString()[..6].ToUpper()}",
            PaidAt = DateTime.UtcNow
        };
        _context.Payments.Add(payment);

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<RentalAgreementDto?> GetActiveTenantAgreementAsync(Guid tenantId, CancellationToken ct = default)
    {
        var agreement = await _context.RentalAgreements
            .AsNoTracking()
            .Where(a => a.TenantId == tenantId && !a.IsDeleted)
            .Include(a => a.Booking).ThenInclude(b => b.Property)
            .Include(a => a.Booking).ThenInclude(b => b.Room)
            .Include(a => a.Booking).ThenInclude(b => b.Seat)
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .OrderByDescending(a => a.StartDate)
            .FirstOrDefaultAsync(ct);

        if (agreement == null) return null;

        return new RentalAgreementDto
        {
            Id = agreement.Id,
            AgreementNumber = agreement.AgreementNumber,
            PropertyName = agreement.Booking.Property.Title,
            PropertyAddress = agreement.Booking.Property.Address + ", " + agreement.Booking.Property.Area,
            TenantName = agreement.Tenant.FullName,
            OwnerName = agreement.Owner.FullName,
            RoomNumber = agreement.Booking.Room != null ? agreement.Booking.Room.RoomNumber : "N/A",
            SeatLabel = agreement.Booking.Seat != null ? agreement.Booking.Seat.SeatLabel : "Full Unit",
            MonthlyRent = agreement.MonthlyRent,
            SecurityDeposit = agreement.SecurityDeposit,
            StartDate = agreement.StartDate,
            EndDate = agreement.EndDate,
            SignedAt = agreement.SignedAt,
            TermsAndConditions = agreement.TermsAndConditions
        };
    }

    public async Task<int> GenerateMonthlyInvoicesAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var activeSeats = await _context.Seats
            .Where(s => s.Status == SeatStatus.Occupied && s.CurrentTenantId.HasValue)
            .Include(s => s.Room).ThenInclude(r => r.Property)
            .ToListAsync(ct);

        int count = 0;
        foreach (var seat in activeSeats)
        {
            bool alreadyInvoiced = await _context.Invoices.AnyAsync(
                i => i.TenantId == seat.CurrentTenantId!.Value &&
                     i.PropertyId == seat.Room.PropertyId &&
                     i.Month == now.Month &&
                     i.Year == now.Year, ct);

            if (!alreadyInvoiced)
            {
                var invoice = new Invoice
                {
                    TenantId = seat.CurrentTenantId!.Value,
                    PropertyId = seat.Room.PropertyId,
                    Month = now.Month,
                    Year = now.Year,
                    RentAmount = seat.SeatRent,
                    UtilityAmount = 500,
                    PreviousDue = 0,
                    TotalAmount = seat.SeatRent + 500,
                    Status = InvoiceStatus.Pending,
                    DueDate = new DateTime(now.Year, now.Month, 5)
                };
                _context.Invoices.Add(invoice);
                count++;
            }
        }

        if (count > 0)
        {
            await _context.SaveChangesAsync(ct);
        }
        return count;
    }
}

