using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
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
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == dto.InvoiceId && i.Property.OwnerId == ownerId && !i.IsDeleted, ct);

        if (invoice == null) return false;

        if (invoice.Status == InvoiceStatus.Paid)
            throw new ValidationException("This invoice has already been paid.");

        var amount = dto.Amount > 0 ? dto.Amount : (dto.AmountPaid ?? 0m);
        if (amount <= 0)
            throw new ValidationException("Payment amount must be greater than zero.");

        var alreadyPaid = invoice.Payments.Sum(p => p.Amount);
        var remaining = invoice.TotalAmount - alreadyPaid;
        if (amount > remaining)
            throw new ValidationException($"Payment amount ({amount}) exceeds remaining balance ({remaining}).");

        var newPaidTotal = alreadyPaid + amount;
        invoice.Status = newPaidTotal >= invoice.TotalAmount ? InvoiceStatus.Paid : InvoiceStatus.PartiallyPaid;
        if (invoice.Status == InvoiceStatus.Paid)
        {
            invoice.PaidAt = DateTime.UtcNow;
        }
        invoice.PaymentMethod = PaymentMethod.Cash;
        invoice.UpdatedAt = DateTime.UtcNow;

        var uniqueSuffix = Guid.NewGuid().ToString("N")[..6].ToUpper();
        var payment = new Payment
        {
            InvoiceId = invoice.Id,
            PayerId = invoice.TenantId,
            Amount = amount,
            PaymentMethod = PaymentMethod.Cash,
            TransactionId = $"CASH-{DateTime.UtcNow:yyyyMMddHHmmss}-{uniqueSuffix}",
            ReceiptNumber = $"REC-{DateTime.UtcNow.Year}-{uniqueSuffix}",
            VerifiedByOwnerId = ownerId,
            PaidAt = DateTime.UtcNow
        };
        _context.Payments.Add(payment);

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> ProcessOnlinePaymentAsync(Guid tenantId, Guid invoiceId, PaymentMethod method, CancellationToken ct = default)
    {
        var invoice = await _context.Invoices
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == invoiceId && i.TenantId == tenantId && !i.IsDeleted, ct);

        if (invoice == null) return false;

        if (invoice.Status == InvoiceStatus.Paid)
            throw new ValidationException("Invoice is already settled.");

        var alreadyPaid = invoice.Payments.Sum(p => p.Amount);
        var amountDue = invoice.TotalAmount - alreadyPaid;
        if (amountDue <= 0)
            throw new ValidationException("No remaining balance due on this invoice.");

        invoice.Status = InvoiceStatus.Paid;
        invoice.PaidAt = DateTime.UtcNow;
        invoice.PaymentMethod = method;
        invoice.UpdatedAt = DateTime.UtcNow;

        var uniqueSuffix = Guid.NewGuid().ToString("N")[..8].ToUpper();
        var payment = new Payment
        {
            InvoiceId = invoice.Id,
            PayerId = tenantId,
            Amount = amountDue,
            PaymentMethod = method,
            TransactionId = $"TXN-{uniqueSuffix}",
            ReceiptNumber = $"REC-{DateTime.UtcNow.Year}-{uniqueSuffix[..6]}",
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
            IsSignedByOwner = agreement.IsSignedByOwner,
            IsSignedByTenant = agreement.IsSignedByTenant,
            IsSigned = agreement.IsSigned,
            SignedAt = agreement.SignedAt,
            TermsAndConditions = agreement.TermsAndConditions
        };
    }

    public async Task<bool> SignAgreementAsync(Guid agreementId, Guid actorId, bool isOwner, string? updatedTerms = null, CancellationToken ct = default)
    {
        var agreement = await _context.RentalAgreements
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);

        if (agreement == null) return false;

        if (isOwner)
        {
            if (agreement.OwnerId != actorId) return false;
            agreement.IsSignedByOwner = true;
            if (!string.IsNullOrWhiteSpace(updatedTerms) && !agreement.IsSignedByTenant)
            {
                agreement.TermsAndConditions = updatedTerms.Trim();
            }
        }
        else
        {
            if (agreement.TenantId != actorId) return false;
            agreement.IsSignedByTenant = true;
        }

        if (agreement.IsSignedByOwner && agreement.IsSignedByTenant)
        {
            agreement.IsSigned = true;
            agreement.SignedAt ??= DateTime.UtcNow;
        }
        agreement.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<int> GenerateMonthlyInvoicesAsync(Guid? ownerId = null, decimal utilityAmount = 0, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var seatsQuery = _context.Seats
            .Where(s => s.Status == SeatStatus.Occupied && s.CurrentTenantId.HasValue && !s.IsDeleted)
            .Include(s => s.Room).ThenInclude(r => r.Property)
            .AsQueryable();

        if (ownerId.HasValue)
        {
            seatsQuery = seatsQuery.Where(s => s.Room.Property.OwnerId == ownerId.Value);
        }

        var activeSeats = await seatsQuery.ToListAsync(ct);
        int count = 0;

        foreach (var seat in activeSeats)
        {
            var tenantId = seat.CurrentTenantId!.Value;
            var propertyId = seat.Room.PropertyId;

            bool alreadyInvoiced = await _context.Invoices.AnyAsync(
                i => i.TenantId == tenantId &&
                     i.PropertyId == propertyId &&
                     i.Month == now.Month &&
                     i.Year == now.Year &&
                     !i.IsDeleted, ct);

            if (!alreadyInvoiced)
            {
                // Sum actual unpaid balance from earlier periods for this tenant/property
                var priorInvoices = await _context.Invoices
                    .Include(i => i.Payments)
                    .Where(i => i.TenantId == tenantId &&
                                i.PropertyId == propertyId &&
                                (i.Year < now.Year || (i.Year == now.Year && i.Month < now.Month)) &&
                                i.Status != InvoiceStatus.Paid &&
                                !i.IsDeleted)
                    .ToListAsync(ct);

                decimal previousDue = priorInvoices.Sum(pi =>
                {
                    var paid = pi.Payments.Sum(p => p.Amount);
                    return Math.Max(0m, pi.TotalAmount - paid);
                });

                var safeUtility = Math.Max(0m, utilityAmount);
                var invoice = new Invoice
                {
                    TenantId = tenantId,
                    PropertyId = propertyId,
                    Month = now.Month,
                    Year = now.Year,
                    RentAmount = seat.SeatRent,
                    UtilityAmount = safeUtility,
                    PreviousDue = previousDue,
                    TotalAmount = seat.SeatRent + safeUtility + previousDue,
                    Status = InvoiceStatus.Pending,
                    DueDate = DateTime.SpecifyKind(new DateTime(now.Year, now.Month, 5), DateTimeKind.Utc)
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
