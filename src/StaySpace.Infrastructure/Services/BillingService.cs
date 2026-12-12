using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class BillingService : IBillingService
{
    private readonly StaySpaceDbContext _context;
    private readonly IEmailDeliveryService? _emailService;

    public BillingService(StaySpaceDbContext context)
        : this(context, null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public BillingService(StaySpaceDbContext context, IEmailDeliveryService? emailService)
    {
        _context = context;
        _emailService = emailService;
    }

    public async Task<List<InvoiceDto>> GetTenantInvoicesAsync(Guid tenantId, CancellationToken ct = default)
    {
        await EnsureMonthlyRentCycleAndAlertsAsync(tenantId: tenantId, ct: ct);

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
            .Where(a => a.TenantId == tenantId && !a.IsDeleted)
            .Include(a => a.Booking).ThenInclude(b => b.Property)
            .Include(a => a.Booking).ThenInclude(b => b.Room)
            .Include(a => a.Booking).ThenInclude(b => b.Seat)
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .OrderByDescending(a => a.StartDate)
            .FirstOrDefaultAsync(ct);

        if (agreement == null) return null;

        bool backfilled = false;
        if (string.IsNullOrWhiteSpace(agreement.VerificationCode))
        {
            agreement.VerificationCode = $"SS-{agreement.Id.ToString("N")[..10].ToUpperInvariant()}";
            backfilled = true;
        }
        if (string.IsNullOrWhiteSpace(agreement.DocumentHash))
        {
            agreement.DocumentHash = ComputeAgreementHash(agreement);
            backfilled = true;
        }
        if (backfilled)
        {
            await _context.SaveChangesAsync(ct);
        }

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
            TermsAndConditions = agreement.TermsAndConditions,
            VerificationCode = agreement.VerificationCode,
            DocumentHash = agreement.DocumentHash,
            OwnerSignedIp = agreement.OwnerSignedIp,
            TenantSignedIp = agreement.TenantSignedIp,
            OwnerSignedAt = agreement.OwnerSignedAt,
            TenantSignedAt = agreement.TenantSignedAt
        };
    }

    public Task<bool> SignAgreementAsync(Guid agreementId, Guid actorId, bool isOwner, string? updatedTerms = null, CancellationToken ct = default)
        => SignAgreementWithAuditAsync(agreementId, actorId, isOwner, updatedTerms, null, false, ct);

    public async Task<bool> SignAgreementWithAuditAsync(
        Guid agreementId,
        Guid actorId,
        bool isOwner,
        string? updatedTerms,
        string? clientIp,
        bool signedViaEmailOtp,
        CancellationToken ct = default)
    {
        var agreement = await _context.RentalAgreements
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .FirstOrDefaultAsync(a => a.Id == agreementId && !a.IsDeleted, ct);

        if (agreement == null) return false;

        var now = DateTime.UtcNow;
        var safeIp = string.IsNullOrWhiteSpace(clientIp) ? "Verified Portal Session" : clientIp.Trim();
        if (safeIp.Length > 64) safeIp = safeIp[..64];

        if (isOwner)
        {
            if (agreement.OwnerId != actorId) return false;
            agreement.IsSignedByOwner = true;
            agreement.OwnerSignedAt ??= now;
            agreement.OwnerSignedIp = safeIp;
            if (!string.IsNullOrWhiteSpace(updatedTerms) && !agreement.IsSignedByTenant)
            {
                agreement.TermsAndConditions = updatedTerms.Trim();
            }
        }
        else
        {
            if (agreement.TenantId != actorId) return false;
            agreement.IsSignedByTenant = true;
            agreement.TenantSignedAt = now;
            agreement.TenantSignedIp = safeIp;
        }

        if (agreement.IsSignedByOwner && agreement.IsSignedByTenant)
        {
            agreement.IsSigned = true;
            agreement.SignedAt ??= now;
        }

        if (string.IsNullOrWhiteSpace(agreement.VerificationCode))
        {
            agreement.VerificationCode = $"SS-{agreement.Id.ToString("N")[..10].ToUpperInvariant()}";
        }
        agreement.DocumentHash = ComputeAgreementHash(agreement);
        agreement.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorEmail = isOwner ? (agreement.Owner?.Email ?? actorId.ToString()) : (agreement.Tenant?.Email ?? actorId.ToString()),
            Action = signedViaEmailOtp ? "AGREEMENT_SIGNED_EMAIL_OTP" : "AGREEMENT_SIGNED",
            TargetType = "RentalAgreement",
            TargetId = agreement.AgreementNumber,
            Details = $"Role={(isOwner ? "Owner" : "Tenant")}, IP={safeIp}, Code={agreement.VerificationCode}, SHA256={agreement.DocumentHash[..16]}..."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<AgreementVerificationResultDto> VerifyAgreementByCodeAsync(string verificationCode, CancellationToken ct = default)
    {
        var code = (verificationCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code))
            return new AgreementVerificationResultDto { Found = false, IsAuthentic = false };

        var agreement = await _context.RentalAgreements
            .AsNoTracking()
            .Where(a => !a.IsDeleted &&
                        ((a.VerificationCode != null && a.VerificationCode.ToUpper() == code) ||
                         a.AgreementNumber.ToUpper() == code))
            .Include(a => a.Booking).ThenInclude(b => b.Property)
            .Include(a => a.Booking).ThenInclude(b => b.Room)
            .Include(a => a.Booking).ThenInclude(b => b.Seat)
            .Include(a => a.Owner)
            .Include(a => a.Tenant)
            .FirstOrDefaultAsync(ct);

        if (agreement == null)
            return new AgreementVerificationResultDto { Found = false, IsAuthentic = false, VerificationCode = code };

        var computedHash = ComputeAgreementHash(agreement);
        bool hashMatches = string.IsNullOrWhiteSpace(agreement.DocumentHash) ||
                           string.Equals(agreement.DocumentHash, computedHash, StringComparison.OrdinalIgnoreCase);

        return new AgreementVerificationResultDto
        {
            Found = true,
            IsAuthentic = hashMatches,
            AgreementNumber = agreement.AgreementNumber,
            VerificationCode = agreement.VerificationCode ?? agreement.AgreementNumber,
            PropertyName = agreement.Booking.Property.Title,
            PropertyAddress = agreement.Booking.Property.Address + ", " + agreement.Booking.Property.Area,
            OwnerName = agreement.Owner.FullName,
            TenantName = agreement.Tenant.FullName,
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
            DocumentHash = agreement.DocumentHash ?? computedHash,
            ComputedHash = computedHash,
            OwnerSignedIp = agreement.OwnerSignedIp,
            TenantSignedIp = agreement.TenantSignedIp
        };
    }

    private static string ComputeAgreementHash(RentalAgreement agreement)
    {
        var canonical = string.Join("|",
            agreement.AgreementNumber.Trim(),
            agreement.TenantId.ToString("N"),
            agreement.OwnerId.ToString("N"),
            agreement.MonthlyRent.ToString("F2", System.Globalization.CultureInfo.InvariantCulture),
            agreement.SecurityDeposit.ToString("F2", System.Globalization.CultureInfo.InvariantCulture),
            agreement.StartDate.ToString("yyyyMMdd"),
            agreement.EndDate.ToString("yyyyMMdd"),
            (agreement.TermsAndConditions ?? string.Empty).Trim());

        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    public async Task<int> GenerateMonthlyInvoicesAsync(Guid? ownerId = null, decimal utilityAmount = 0, CancellationToken ct = default)
    {
        var result = await EnsureMonthlyRentCycleCoreAsync(
            tenantId: null,
            ownerId: ownerId,
            utilityAmount: utilityAmount,
            simulateWindow: false,
            asOfDhakaTime: null,
            ct: ct);
        return result.InvoicesGenerated;
    }

    public Task<RentReminderRunResultDto> EnsureMonthlyRentCycleAndAlertsAsync(
        Guid? tenantId = null,
        Guid? ownerId = null,
        bool simulateWindow = false,
        DateTime? asOfDhakaTime = null,
        CancellationToken ct = default)
        => EnsureMonthlyRentCycleCoreAsync(tenantId, ownerId, 0m, simulateWindow, asOfDhakaTime, ct);

    public async Task<RentCycleAlertStatusDto> GetTenantRentAlertStatusAsync(
        Guid tenantId,
        DateTime? asOfDhakaTime = null,
        CancellationToken ct = default)
    {
        var dhakaNow = asOfDhakaTime ?? GetBangladeshNow();
        await EnsureMonthlyRentCycleCoreAsync(tenantId, null, 0m, false, dhakaNow, ct);

        var targets = await GetActiveTenancyBillingTargetsAsync(tenantId, null, ct);
        var unpaidInvoices = await _context.Invoices
            .AsNoTracking()
            .Include(i => i.Property)
            .Include(i => i.Payments)
            .Where(i => i.TenantId == tenantId && i.Status != InvoiceStatus.Paid && !i.IsDeleted)
            .OrderByDescending(i => i.Year)
            .ThenByDescending(i => i.Month)
            .ToListAsync(ct);

        decimal totalDue = unpaidInvoices.Sum(i => Math.Max(0m, i.TotalAmount - i.Payments.Sum(p => p.Amount)));
        var currentInvoice = unpaidInvoices.FirstOrDefault(i => i.Month == dhakaNow.Month && i.Year == dhakaNow.Year)
                             ?? unpaidInvoices.FirstOrDefault();

        var duePrefix = $"/portal/tenant/invoices?cycle={dhakaNow.Year}-{dhakaNow.Month:D2}&alert=due";
        bool hasUnreadSimulatedDemo = totalDue > 0 && await _context.Notifications.AsNoTracking().AnyAsync(
            n => n.UserId == tenantId &&
                 n.Category == "Payment" &&
                 !n.IsRead &&
                 !n.IsDeleted &&
                 n.TargetUrl != null &&
                 n.TargetUrl.StartsWith(duePrefix), ct);

        bool inCalendarWindow = dhakaNow.Day is >= 1 and <= 5;
        bool hasUnpaid = totalDue > 0;

        return new RentCycleAlertStatusDto
        {
            HasActiveTenancy = targets.Count > 0 || unpaidInvoices.Count > 0,
            CycleMonth = dhakaNow.Month,
            CycleYear = dhakaNow.Year,
            CycleLabel = new DateTime(dhakaNow.Year, dhakaNow.Month, 1).ToString("MMMM yyyy"),
            LocalDayOfMonth = dhakaNow.Day,
            IsInDueWindow = hasUnpaid && inCalendarWindow,
            IsOverdueWindow = hasUnpaid && dhakaNow.Day > 5,
            IsSimulatedDemoAlert = hasUnpaid && !inCalendarWindow && hasUnreadSimulatedDemo,
            DaysRemainingInWindow = inCalendarWindow ? Math.Max(0, 5 - dhakaNow.Day) : 0,
            TotalDueAmount = totalDue,
            CurrentInvoiceId = currentInvoice?.Id,
            PropertyTitle = currentInvoice?.Property.Title ?? targets.FirstOrDefault()?.PropertyTitle,
            DueDate = currentInvoice?.DueDate ?? DateTime.SpecifyKind(new DateTime(dhakaNow.Year, dhakaNow.Month, 5), DateTimeKind.Utc)
        };
    }

    private sealed record TenancyBillingTarget(Guid TenantId, Guid PropertyId, decimal RentAmount, string PropertyTitle);

    private static DateTime GetBangladeshNow() => DateTime.UtcNow.AddHours(6);

    private async Task<List<TenancyBillingTarget>> GetActiveTenancyBillingTargetsAsync(
        Guid? tenantId,
        Guid? ownerId,
        CancellationToken ct)
    {
        var result = new List<TenancyBillingTarget>();
        var seenPairs = new HashSet<(Guid TenantId, Guid PropertyId)>();

        var seatQuery = _context.Seats
            .AsNoTracking()
            .Where(s => s.Status == SeatStatus.Occupied && s.CurrentTenantId.HasValue && !s.IsDeleted)
            .Include(s => s.Room).ThenInclude(r => r.Property)
            .AsQueryable();

        if (tenantId.HasValue)
            seatQuery = seatQuery.Where(s => s.CurrentTenantId == tenantId.Value);
        if (ownerId.HasValue)
            seatQuery = seatQuery.Where(s => s.Room.Property.OwnerId == ownerId.Value);

        var activeSeats = await seatQuery.ToListAsync(ct);
        foreach (var seat in activeSeats)
        {
            var tid = seat.CurrentTenantId!.Value;
            var pid = seat.Room.PropertyId;
            if (seenPairs.Add((tid, pid)))
            {
                var rent = seat.SeatRent > 0 ? seat.SeatRent : seat.Room.Property.BaseRent;
                result.Add(new TenancyBillingTarget(tid, pid, rent, seat.Room.Property.Title));
            }
        }

        var bookingQuery = _context.Bookings
            .AsNoTracking()
            .Where(b => b.Status == BookingStatus.CheckedIn && !b.IsDeleted)
            .Include(b => b.Property)
            .AsQueryable();

        if (tenantId.HasValue)
            bookingQuery = bookingQuery.Where(b => b.SeekerId == tenantId.Value);
        if (ownerId.HasValue)
            bookingQuery = bookingQuery.Where(b => b.Property.OwnerId == ownerId.Value);

        var activeBookings = await bookingQuery.ToListAsync(ct);
        foreach (var b in activeBookings)
        {
            if (seenPairs.Add((b.SeekerId, b.PropertyId)))
            {
                var rent = b.MonthlyRent > 0 ? b.MonthlyRent : b.Property.BaseRent;
                result.Add(new TenancyBillingTarget(b.SeekerId, b.PropertyId, rent, b.Property.Title));
            }
        }

        var histQuery = _context.TenantOccupancyHistories
            .AsNoTracking()
            .Where(h => h.Status == "Active" && h.TenantUserId.HasValue && !h.IsDeleted)
            .Include(h => h.Property)
            .AsQueryable();

        if (tenantId.HasValue)
            histQuery = histQuery.Where(h => h.TenantUserId == tenantId.Value);
        if (ownerId.HasValue)
            histQuery = histQuery.Where(h => h.Property.OwnerId == ownerId.Value);

        var activeHistories = await histQuery.ToListAsync(ct);
        foreach (var h in activeHistories)
        {
            var tid = h.TenantUserId!.Value;
            if (seenPairs.Add((tid, h.PropertyId)))
            {
                var rent = h.MonthlyRent > 0 ? h.MonthlyRent : h.Property.BaseRent;
                result.Add(new TenancyBillingTarget(tid, h.PropertyId, rent, h.Property.Title));
            }
        }

        return result;
    }

    private async Task<RentReminderRunResultDto> EnsureMonthlyRentCycleCoreAsync(
        Guid? tenantId,
        Guid? ownerId,
        decimal utilityAmount,
        bool simulateWindow,
        DateTime? asOfDhakaTime,
        CancellationToken ct)
    {
        var dhakaNow = asOfDhakaTime ?? GetBangladeshNow();
        var year = dhakaNow.Year;
        var month = dhakaNow.Month;
        var monthName = new DateTime(year, month, 1).ToString("MMMM yyyy");

        var targets = await GetActiveTenancyBillingTargetsAsync(tenantId, ownerId, ct);
        int generated = 0;

        foreach (var target in targets)
        {
            bool alreadyInvoiced = await _context.Invoices.AnyAsync(
                i => i.TenantId == target.TenantId &&
                     i.PropertyId == target.PropertyId &&
                     i.Month == month &&
                     i.Year == year &&
                     !i.IsDeleted, ct);

            if (!alreadyInvoiced && target.RentAmount > 0)
            {
                var priorInvoices = await _context.Invoices
                    .Include(i => i.Payments)
                    .Where(i => i.TenantId == target.TenantId &&
                                i.PropertyId == target.PropertyId &&
                                (i.Year < year || (i.Year == year && i.Month < month)) &&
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
                    TenantId = target.TenantId,
                    PropertyId = target.PropertyId,
                    Month = month,
                    Year = year,
                    RentAmount = target.RentAmount,
                    UtilityAmount = safeUtility,
                    PreviousDue = previousDue,
                    TotalAmount = target.RentAmount + safeUtility + previousDue,
                    Status = InvoiceStatus.Pending,
                    DueDate = DateTime.SpecifyKind(new DateTime(year, month, 5), DateTimeKind.Utc)
                };
                _context.Invoices.Add(invoice);
                generated++;
            }
        }

        if (generated > 0)
        {
            await _context.SaveChangesAsync(ct);
        }

        var unpaidQuery = _context.Invoices
            .Include(i => i.Property)
            .Include(i => i.Payments)
            .Where(i => i.Month == month && i.Year == year && i.Status != InvoiceStatus.Paid && !i.IsDeleted)
            .AsQueryable();

        if (tenantId.HasValue)
            unpaidQuery = unpaidQuery.Where(i => i.TenantId == tenantId.Value);
        if (ownerId.HasValue)
            unpaidQuery = unpaidQuery.Where(i => i.Property.OwnerId == ownerId.Value);

        var cycleInvoices = await unpaidQuery.ToListAsync(ct);
        int sent = 0;
        int markedOverdue = 0;

        bool isDueWindow = dhakaNow.Day is >= 1 and <= 5 || simulateWindow;
        bool isOverdueWindow = !isDueWindow && dhakaNow.Day > 5;

        if (cycleInvoices.Count > 0 && (isDueWindow || isOverdueWindow))
        {
            var tenantIds = cycleInvoices.Select(i => i.TenantId).Distinct().ToList();
            var optedOutTenants = (await _context.NotificationPreferences
                .AsNoTracking()
                .Where(p => tenantIds.Contains(p.UserId) && !p.PaymentAlertsEnabled && !p.IsDeleted)
                .Select(p => p.UserId)
                .ToListAsync(ct)).ToHashSet();

            var existingNotifs = await _context.Notifications
                .Where(n => tenantIds.Contains(n.UserId) && n.Category == "Payment" && !n.IsDeleted && n.TargetUrl != null)
                .ToListAsync(ct);

            var tenantUsers = await _context.Users.AsNoTracking()
                .Where(u => tenantIds.Contains(u.Id) && !u.IsDeleted)
                .ToDictionaryAsync(u => u.Id, ct);

            var alertKind = isDueWindow ? "due" : "overdue";
            var daysLeft = Math.Max(0, 5 - dhakaNow.Day);

            foreach (var inv in cycleInvoices)
            {
                var remaining = Math.Max(0m, inv.TotalAmount - inv.Payments.Sum(p => p.Amount));
                if (remaining <= 0)
                    continue;

                if (isOverdueWindow && inv.Status == InvoiceStatus.Pending)
                {
                    inv.Status = InvoiceStatus.Overdue;
                    inv.UpdatedAt = DateTime.UtcNow;
                    markedOverdue++;
                }

                if (!simulateWindow && optedOutTenants.Contains(inv.TenantId))
                    continue;

                var targetUrl = $"/portal/tenant/invoices?cycle={year}-{month:D2}&alert={alertKind}&inv={inv.Id}";
                var existing = existingNotifs.FirstOrDefault(n => n.UserId == inv.TenantId && n.TargetUrl == targetUrl);

                if (existing != null)
                {
                    if (simulateWindow && existing.IsRead)
                    {
                        existing.IsRead = false;
                        existing.UpdatedAt = DateTime.UtcNow;
                        sent++;
                    }
                    continue;
                }

                var title = isDueWindow
                    ? "Monthly Rent Due (1st–5th Reminder)"
                    : "Overdue Monthly Rent Alert";

                var message = isDueWindow
                    ? $"{inv.Property.Title}: Please pay {monthName} rent (৳{remaining:N0}) between the 1st and 5th.{(dhakaNow.Day <= 5 ? $" {daysLeft} day(s) remaining before due date." : "")}"
                    : $"{inv.Property.Title}: {monthName} rent balance (৳{remaining:N0}) is past the 5th due date. Please pay now via SSLCommerz or cash handover.";

                var notif = new Notification
                {
                    UserId = inv.TenantId,
                    Title = title,
                    Message = message,
                    Category = "Payment",
                    TargetUrl = targetUrl,
                    IsRead = false
                };
                _context.Notifications.Add(notif);
                existingNotifs.Add(notif);
                sent++;

                if (_emailService != null && tenantUsers.TryGetValue(inv.TenantId, out var tUser) && !string.IsNullOrWhiteSpace(tUser.Email))
                {
                    await _emailService.SendNotificationEmailAsync(
                        tUser.Email,
                        tUser.FullName,
                        $"StaySpace {title} — {monthName}",
                        $"<p>Hello {WebUtility.HtmlEncode(tUser.FullName)},</p><p>{WebUtility.HtmlEncode(message)}</p>",
                        ct);
                }
            }

            if (sent > 0 || markedOverdue > 0)
            {
                await _context.SaveChangesAsync(ct);
            }
        }

        return new RentReminderRunResultDto
        {
            InvoicesGenerated = generated,
            NotificationsSent = sent,
            MarkedOverdue = markedOverdue,
            CycleLabel = monthName,
            SimulatedWindow = simulateWindow
        };
    }
}
