using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// Rent sent straight to the owner by bKash, Nagad, Rocket or bank. The site never touches the money: the tenant
/// reports the transaction number and the owner, who sees it in their own account, confirms it.
/// </summary>
public class ManualPaymentService
{
    private static readonly string[] Channels = { "bKash", "Nagad", "Rocket", "Bank" };
    private readonly StaySpaceDbContext _context;

    public ManualPaymentService(StaySpaceDbContext context) => _context = context;

    private static decimal Remaining(Invoice invoice) =>
        invoice.Status == InvoiceStatus.Paid ? 0m : Math.Max(0m, invoice.OwnAmount - invoice.Payments.Sum(p => p.Amount));

    public async Task<ManualPaymentInfoDto> GetForInvoiceAsync(Guid tenantId, Guid invoiceId, CancellationToken ct = default)
    {
        var invoice = await _context.Invoices.AsNoTracking()
                          .Include(i => i.Payments).Include(i => i.Property).ThenInclude(p => p.Owner)
                          .FirstOrDefaultAsync(i => i.Id == invoiceId && i.TenantId == tenantId && !i.IsDeleted, ct)
                      ?? throw new NotFoundException("Bill not found.");
        return new ManualPaymentInfoDto
        {
            OwnerName = invoice.Property.Owner.FullName,
            OwnerPhone = invoice.Property.Owner.Phone,
            Remaining = Remaining(invoice),
            Payments = await LoadAsync(_context.ManualPayments.Where(p => p.InvoiceId == invoiceId && p.TenantId == tenantId), ct)
        };
    }

    public Task<List<ManualPaymentDto>> GetPendingForOwnerAsync(Guid ownerId, CancellationToken ct = default) =>
        LoadAsync(_context.ManualPayments.Where(p => p.OwnerId == ownerId && p.Status == "Pending"), ct);

    public async Task SubmitAsync(Guid tenantId, SubmitManualPaymentDto dto, CancellationToken ct = default)
    {
        var channel = Channels.FirstOrDefault(c => c.Equals(dto.Channel?.Trim(), StringComparison.OrdinalIgnoreCase))
                      ?? throw new ValidationException("বিকাশ, নগদ, রকেট বা ব্যাংক বেছে নিন। / Choose bKash, Nagad, Rocket or bank.");
        var trxId = new string((dto.TrxId ?? string.Empty).Where(char.IsAsciiLetterOrDigit).ToArray()).ToUpperInvariant();
        if (trxId.Length is < 6 or > 40)
            throw new ValidationException("লেনদেনের নম্বর (TrxID) ঠিকভাবে লিখুন। / Please enter the transaction number (TrxID) correctly.");

        var invoice = await _context.Invoices.Include(i => i.Payments).Include(i => i.Property)
                          .FirstOrDefaultAsync(i => i.Id == dto.InvoiceId && i.TenantId == tenantId && !i.IsDeleted, ct)
                      ?? throw new NotFoundException("Bill not found.");
        var remaining = Remaining(invoice);
        if (remaining <= 0)
            throw new ValidationException("এই বিল আগেই পরিশোধ হয়েছে। / This bill is already paid.");
        if (dto.Amount <= 0 || dto.Amount > remaining)
            throw new ValidationException($"টাকার পরিমাণ ১ থেকে {remaining:0} এর মধ্যে দিন। / Enter an amount up to ৳{remaining:N0}.");
        if (await _context.ManualPayments.AnyAsync(p => p.InvoiceId == invoice.Id && p.Status == "Pending", ct))
            throw new ValidationException("আগের পেমেন্টটি মালিক এখনো দেখেননি। / The owner has not checked your last payment yet.");
        // One transaction can pay one bill once. A rejected number may be sent again, for example after a typing mistake.
        if (await _context.ManualPayments.AnyAsync(p => p.TrxId == trxId && p.Channel == channel && p.Status != "Rejected", ct))
            throw new ValidationException("এই TrxID আগে ব্যবহার হয়েছে। / This TrxID was already used.");

        _context.ManualPayments.Add(new ManualPayment
        {
            InvoiceId = invoice.Id, TenantId = tenantId, OwnerId = invoice.Property.OwnerId, Channel = channel,
            TrxId = trxId, SenderPhone = Text.Clip(dto.SenderPhone, 20), Amount = dto.Amount
        });
        Notify(invoice.Property.OwnerId, "ভাড়া পাঠানোর খবর / Rent payment to check",
            $"{channel} ৳{dto.Amount:N0}, TrxID {trxId} ({invoice.Property.Title}, {invoice.Month}/{invoice.Year}). Check your own {channel} account, then confirm.",
            "/portal/owner/invoices");
        await _context.SaveChangesAsync(ct);
    }

    public async Task ConfirmAsync(Guid ownerId, Guid id, CancellationToken ct = default)
    {
        await using var tx = await _context.Database.BeginTransactionAsync(ct);
        var payment = await ClaimAsync(ownerId, id, "Confirmed", null, ct);
        var invoice = await _context.Invoices.Include(i => i.Payments).Include(i => i.Property)
                          .FirstOrDefaultAsync(i => i.Id == payment.InvoiceId && i.Property.OwnerId == ownerId && !i.IsDeleted, ct)
                      ?? throw new NotFoundException("Bill not found.");

        // The bill may have been paid another way in the meantime; then nothing is changed.
        var remaining = Remaining(invoice);
        if (payment.Amount > remaining)
            throw new ValidationException($"বিলে এখন বাকি ৳{remaining:N0}। / Only ৳{remaining:N0} is still due on this bill.");

        invoice.DropCarriedDue();
        var method = payment.Channel switch { "bKash" => PaymentMethod.bKash, "Nagad" => PaymentMethod.Nagad, _ => PaymentMethod.DigitalPayment };
        var now = DateTime.UtcNow;
        invoice.Status = payment.Amount >= remaining ? InvoiceStatus.Paid : InvoiceStatus.PartiallyPaid;
        if (invoice.Status == InvoiceStatus.Paid) invoice.PaidAt = now;
        invoice.PaymentMethod = method;
        invoice.UpdatedAt = now;

        var receipt = $"REC-{now.Year}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
        _context.Payments.Add(new Payment
        {
            InvoiceId = invoice.Id, PayerId = payment.TenantId, Amount = payment.Amount, PaymentMethod = method,
            TransactionId = payment.TrxId, ReceiptNumber = receipt, VerifiedByOwnerId = ownerId, PaidAt = now
        });
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId, Action = "MANUAL_PAYMENT_CONFIRMED", TargetType = "Invoice", TargetId = invoice.Id.ToString(),
            Details = $"Owner confirmed ৳{payment.Amount:N0} by {payment.Channel}, TrxID {payment.TrxId}. Receipt {receipt}."
        });
        Notify(payment.TenantId, "ভাড়া নিশ্চিত হয়েছে / Rent confirmed",
            $"Your landlord confirmed ৳{payment.Amount:N0} for {invoice.Property.Title} ({invoice.Month}/{invoice.Year}). Receipt {receipt}.",
            "/portal/tenant/invoices");
        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task RejectAsync(Guid ownerId, Guid id, string? reason, CancellationToken ct = default)
    {
        var text = Text.Clip(reason, 300);
        await using var tx = await _context.Database.BeginTransactionAsync(ct);
        var payment = await ClaimAsync(ownerId, id, "Rejected", text, ct);
        Notify(payment.TenantId, "পেমেন্ট মেলেনি / Payment not found",
            $"Your landlord could not find {payment.Channel} TrxID {payment.TrxId}. {text}".Trim(), "/portal/tenant/invoices");
        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    /// <summary>Only one click can decide a payment, also when the button is pressed twice.</summary>
    private async Task<ManualPayment> ClaimAsync(Guid ownerId, Guid id, string status, string? reason, CancellationToken ct)
    {
        var payment = await _context.ManualPayments.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id && p.OwnerId == ownerId, ct)
                      ?? throw new NotFoundException("Payment not found.");
        var now = DateTime.UtcNow;
        var changed = await _context.ManualPayments.Where(p => p.Id == id && p.Status == "Pending")
            .ExecuteUpdateAsync(set => set
                .SetProperty(p => p.Status, status)
                .SetProperty(p => p.RejectReason, reason)
                .SetProperty(p => p.DecidedAt, now)
                .SetProperty(p => p.UpdatedAt, now), ct);
        return changed == 0 ? throw new ValidationException("This payment was already decided.") : payment;
    }

    private async Task<List<ManualPaymentDto>> LoadAsync(IQueryable<ManualPayment> payments, CancellationToken ct)
    {
        var rows = await (from p in payments.AsNoTracking()
               join i in _context.Invoices.AsNoTracking() on p.InvoiceId equals i.Id
               join u in _context.Users.AsNoTracking() on p.TenantId equals u.Id
               orderby p.CreatedAt descending
               select new ManualPaymentDto
               {
                   Id = p.Id, InvoiceId = p.InvoiceId, TenantName = u.FullName, PropertyTitle = i.Property.Title, Month = i.Month, Year = i.Year,
                   Channel = p.Channel, TrxId = p.TrxId, SenderPhone = p.SenderPhone, Amount = p.Amount, Status = p.Status,
                   RejectReason = p.RejectReason, CreatedAt = p.CreatedAt
               }).Take(200).ToListAsync(ct);
        foreach (var row in rows) row.CreatedAt = Text.AsUtc(row.CreatedAt);
        return rows;
    }

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification { UserId = userId, Title = title, Message = message, Category = "Payment", TargetUrl = url });
}
