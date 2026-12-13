using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class DepositService : IDepositService
{
    private readonly StaySpaceDbContext _context;
    private readonly IEmailDeliveryService? _emailService;

    public DepositService(StaySpaceDbContext context)
        : this(context, null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public DepositService(StaySpaceDbContext context, IEmailDeliveryService? emailService)
    {
        _context = context;
        _emailService = emailService;
    }

    public async Task<List<SecurityDepositDto>> GetTenantDepositsAsync(Guid tenantId, CancellationToken ct = default)
    {
        await SyncMissingDepositsFromAgreementsAsync(tenantId, null, ct);

        var list = await _context.SecurityDepositRecords.AsNoTracking()
            .Where(d => d.TenantId == tenantId && !d.IsDeleted)
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync(ct);

        return await MapListAsync(list, ct);
    }

    public async Task<List<SecurityDepositDto>> GetOwnerDepositsAsync(Guid ownerId, CancellationToken ct = default)
    {
        await SyncMissingDepositsFromAgreementsAsync(null, ownerId, ct);

        var list = await _context.SecurityDepositRecords.AsNoTracking()
            .Where(d => d.OwnerId == ownerId && !d.IsDeleted)
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync(ct);

        return await MapListAsync(list, ct);
    }

    public async Task<SecurityDepositDto> EnsureOrCreateDepositAsync(Guid actorId, CreateDepositRecordDto dto, CancellationToken ct = default)
    {
        if (dto.InitialAmount <= 0)
            throw new ValidationException("Initial security deposit amount must be greater than zero.");

        var prop = await _context.Properties.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct)
            ?? throw new NotFoundException("Property not found.");

        var tenantId = dto.TenantId ?? actorId;
        if (prop.OwnerId != actorId && tenantId != actorId)
            throw new UnauthorizedAccessException("Access denied creating deposit record for another user.");

        var existing = await _context.SecurityDepositRecords
            .FirstOrDefaultAsync(d => d.PropertyId == prop.Id && d.TenantId == tenantId && !d.IsDeleted, ct);
        if (existing != null)
            return (await MapListAsync(new List<SecurityDepositRecord> { existing }, ct)).First();

        var isTenantHere = await _context.Bookings.AnyAsync(b => b.PropertyId == prop.Id && b.SeekerId == tenantId && !b.IsDeleted
                               && (b.Status == BookingStatus.Approved || b.Status == BookingStatus.CheckedIn || b.Status == BookingStatus.Completed), ct)
                           || await _context.TenantOccupancyHistories.AnyAsync(h => h.PropertyId == prop.Id && h.TenantUserId == tenantId && !h.IsDeleted, ct);
        if (!isTenantHere)
            throw new ValidationException("A deposit can only be tracked for a tenant of this property.");

        var rec = new SecurityDepositRecord
        {
            PropertyId = prop.Id,
            TenantId = tenantId,
            OwnerId = prop.OwnerId,
            InitialAmount = dto.InitialAmount,
            Status = "Held"
        };
        _context.SecurityDepositRecords.Add(rec);
        await _context.SaveChangesAsync(ct);

        return (await MapListAsync(new List<SecurityDepositRecord> { rec }, ct)).First();
    }

    public async Task<SecurityDepositDto> ProposeDeductionOrRefundAsync(
        Guid ownerId,
        Guid depositId,
        ProposeDepositDeductionDto dto,
        CancellationToken ct = default)
    {
        var rec = await _context.SecurityDepositRecords
            .FirstOrDefaultAsync(d => d.Id == depositId && d.OwnerId == ownerId && !d.IsDeleted, ct)
            ?? throw new NotFoundException("Security deposit record not found.");

        if (rec.Status is "Refunded" or "ResolvedByAdmin")
            throw new ValidationException("This deposit is already settled.");

        if (dto.DeductionAmount < 0 || dto.DeductionAmount > rec.InitialAmount)
            throw new ValidationException("Deduction amount must be between 0 and initial security deposit.");

        if (dto.DeductionAmount > 0 && string.IsNullOrWhiteSpace(dto.Reason))
            throw new ValidationException("Please provide an itemized reason for deducting from the security deposit.");

        rec.ProposedDeduction = dto.DeductionAmount;
        rec.DeductionReason = string.IsNullOrWhiteSpace(dto.Reason) ? "Full deposit cleared without deduction." : dto.Reason.Trim();
        rec.OwnerProofImagesCsv = SerializeImageList(dto.ProofImages);
        rec.Status = "DeductionProposed";
        rec.UpdatedAt = DateTime.UtcNow;

        var refundPreview = Math.Max(0m, rec.InitialAmount - rec.ProposedDeduction);
        _context.Notifications.Add(new Notification
        {
            UserId = rec.TenantId,
            Title = "Security Deposit Settlement Proposed",
            Message = $"Landlord proposed refund of ৳{refundPreview:N0} (deduction ৳{rec.ProposedDeduction:N0}). Review & confirm or open a dispute.",
            Category = "Payment",
            TargetUrl = "/portal/tenant/deposits",
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);
        return (await MapListAsync(new List<SecurityDepositRecord> { rec }, ct)).First();
    }

    public async Task<SecurityDepositDto> TenantRespondAsync(
        Guid tenantId,
        Guid depositId,
        bool acceptSettlement,
        OpenDepositDisputeDto? dispute = null,
        CancellationToken ct = default)
    {
        var rec = await _context.SecurityDepositRecords
            .FirstOrDefaultAsync(d => d.Id == depositId && d.TenantId == tenantId && !d.IsDeleted, ct)
            ?? throw new NotFoundException("Security deposit record not found.");

        if (rec.Status is "Refunded" or "ResolvedByAdmin")
            throw new ValidationException("This deposit is already settled.");

        var now = DateTime.UtcNow;
        if (acceptSettlement)
        {
            if (rec.Status != "DeductionProposed")
                throw new ValidationException("Your landlord has not proposed a refund yet.");

            rec.TenantConfirmed = true;
            rec.RefundedAmount = Math.Max(0m, rec.InitialAmount - rec.ProposedDeduction);
            rec.Status = "Refunded";
            rec.ResolvedAt = now;
            rec.UpdatedAt = now;

            _context.Notifications.Add(new Notification
            {
                UserId = rec.OwnerId,
                Title = "Tenant Confirmed Deposit Settlement",
                Message = $"Tenant confirmed deposit refund of ৳{rec.RefundedAmount:N0}.",
                Category = "Payment",
                TargetUrl = "/portal/owner/deposits",
                IsRead = false
            });
        }
        else
        {
            if (dispute == null || string.IsNullOrWhiteSpace(dispute.Reason))
                throw new ValidationException("Please explain the reason for disputing this security deposit deduction.");

            rec.Status = "Disputed";
            rec.DisputeReason = dispute.Reason.Trim();
            rec.TenantProofImagesCsv = SerializeImageList(dispute.ProofImages);
            rec.DisputedAt = now;
            rec.UpdatedAt = now;

            _context.Notifications.Add(new Notification
            {
                UserId = rec.OwnerId,
                Title = "Security Deposit Disputed by Tenant",
                Message = $"Tenant opened a dispute on ৳{rec.InitialAmount:N0} deposit: {rec.DisputeReason}",
                Category = "Payment",
                TargetUrl = "/portal/owner/deposits",
                IsRead = false
            });

            var admins = await _context.Users.AsNoTracking()
                .Where(u => u.Role == UserRole.SuperAdmin && !u.IsDeleted)
                .ToListAsync(ct);

            foreach (var admin in admins)
            {
                _context.Notifications.Add(new Notification
                {
                    UserId = admin.Id,
                    Title = "New Deposit Dispute Requires Mediation",
                    Message = $"Deposit dispute opened for ৳{rec.InitialAmount:N0} (Owner proposed ৳{rec.ProposedDeduction:N0} deduction).",
                    Category = "System",
                    TargetUrl = "/admin/deposits",
                    IsRead = false
                });

                if (_emailService != null)
                {
                    await _emailService.SendNotificationEmailAsync(
                        admin.Email,
                        admin.FullName,
                        "StaySpace Deposit Dispute Opened",
                        $"<p>A tenant opened a deposit dispute (Initial: ৳{rec.InitialAmount:N0}, Proposed Deduction: ৳{rec.ProposedDeduction:N0}).</p><p>Reason: {WebUtility.HtmlEncode(rec.DisputeReason)}</p>",
                        ct);
                }
            }
        }

        await _context.SaveChangesAsync(ct);
        return (await MapListAsync(new List<SecurityDepositRecord> { rec }, ct)).First();
    }

    public async Task<List<SecurityDepositDto>> GetAllForAdminAsync(CancellationToken ct = default)
    {
        var list = await _context.SecurityDepositRecords.AsNoTracking()
            .Where(d => !d.IsDeleted)
            .OrderByDescending(d => d.Status == "Disputed")
            .ThenByDescending(d => d.CreatedAt)
            .ToListAsync(ct);

        return await MapListAsync(list, ct);
    }

    public async Task<SecurityDepositDto> ResolveDisputeByAdminAsync(
        Guid adminId,
        string? adminEmail,
        Guid depositId,
        ResolveDepositDisputeDto dto,
        CancellationToken ct = default)
    {
        var rec = await _context.SecurityDepositRecords
            .FirstOrDefaultAsync(d => d.Id == depositId && !d.IsDeleted, ct)
            ?? throw new NotFoundException("Security deposit record not found.");

        if (dto.AwardedRefundAmount < 0 || dto.AwardedRefundAmount > rec.InitialAmount)
            throw new ValidationException("Awarded refund must be between 0 and the original deposit amount.");

        var now = DateTime.UtcNow;
        rec.AdminAwardedRefund = dto.AwardedRefundAmount;
        rec.RefundedAmount = dto.AwardedRefundAmount;
        rec.ProposedDeduction = Math.Max(0m, rec.InitialAmount - dto.AwardedRefundAmount);
        rec.AdminDecisionNote = string.IsNullOrWhiteSpace(dto.DecisionNote) ? "Resolved via StaySpace Admin Mediation." : dto.DecisionNote.Trim();
        rec.ResolvedByAdminId = adminId;
        rec.ResolvedAt = now;
        rec.Status = "ResolvedByAdmin";
        rec.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? adminId.ToString(),
            Action = "DEPOSIT_DISPUTE_RESOLVED",
            TargetType = "SecurityDepositRecord",
            TargetId = rec.Id.ToString(),
            Details = $"Awarded refund BDT {dto.AwardedRefundAmount:N0} of BDT {rec.InitialAmount:N0}. Note: {rec.AdminDecisionNote}"
        });

        _context.Notifications.Add(new Notification
        {
            UserId = rec.TenantId,
            Title = "Deposit Dispute Resolved by Admin",
            Message = $"Admin finalized your deposit refund at ৳{dto.AwardedRefundAmount:N0}. Note: {rec.AdminDecisionNote}",
            Category = "Payment",
            TargetUrl = "/portal/tenant/deposits",
            IsRead = false
        });

        _context.Notifications.Add(new Notification
        {
            UserId = rec.OwnerId,
            Title = "Deposit Dispute Mediated by Admin",
            Message = $"Admin set final refund at ৳{dto.AwardedRefundAmount:N0} (Owner retention ৳{rec.ProposedDeduction:N0}).",
            Category = "Payment",
            TargetUrl = "/portal/owner/deposits",
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);
        return (await MapListAsync(new List<SecurityDepositRecord> { rec }, ct)).First();
    }

    private async Task SyncMissingDepositsFromAgreementsAsync(Guid? tenantId, Guid? ownerId, CancellationToken ct)
    {
        var query = _context.RentalAgreements.AsNoTracking()
            .Include(a => a.Booking)
            .Where(a => !a.IsDeleted && a.SecurityDeposit > 0)
            .AsQueryable();

        if (tenantId.HasValue) query = query.Where(a => a.TenantId == tenantId.Value);
        if (ownerId.HasValue) query = query.Where(a => a.OwnerId == ownerId.Value);

        var agreements = await query.ToListAsync(ct);
        if (agreements.Count == 0) return;

        var existingKeys = (await _context.SecurityDepositRecords.AsNoTracking()
            .Where(d => !d.IsDeleted)
            .Select(d => new { d.PropertyId, d.TenantId })
            .ToListAsync(ct))
            .Select(x => (x.PropertyId, x.TenantId))
            .ToHashSet();

        int added = 0;
        foreach (var ag in agreements)
        {
            if (existingKeys.Add((ag.Booking.PropertyId, ag.TenantId)))
            {
                _context.SecurityDepositRecords.Add(new SecurityDepositRecord
                {
                    BookingId = ag.BookingId,
                    PropertyId = ag.Booking.PropertyId,
                    TenantId = ag.TenantId,
                    OwnerId = ag.OwnerId,
                    InitialAmount = ag.SecurityDeposit,
                    Status = "Held"
                });
                added++;
            }
        }

        if (added > 0)
            await _context.SaveChangesAsync(ct);
    }

    private async Task<List<SecurityDepositDto>> MapListAsync(List<SecurityDepositRecord> list, CancellationToken ct)
    {
        if (list.Count == 0) return new List<SecurityDepositDto>();

        var propIds = list.Select(d => d.PropertyId).Distinct().ToList();
        var userIds = list.SelectMany(d => new[] { d.TenantId, d.OwnerId }).Distinct().ToList();

        var props = await _context.Properties.AsNoTracking()
            .Where(p => propIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => p.Title, ct);

        var users = await _context.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FullName, ct);

        return list.Select(d => new SecurityDepositDto
        {
            Id = d.Id,
            BookingId = d.BookingId,
            PropertyId = d.PropertyId,
            PropertyTitle = props.GetValueOrDefault(d.PropertyId, "Residence"),
            TenantId = d.TenantId,
            TenantName = users.GetValueOrDefault(d.TenantId, "Tenant"),
            OwnerId = d.OwnerId,
            OwnerName = users.GetValueOrDefault(d.OwnerId, "Owner"),
            InitialAmount = d.InitialAmount,
            ProposedDeduction = d.ProposedDeduction,
            RefundedAmount = d.RefundedAmount,
            Status = d.Status,
            DeductionReason = d.DeductionReason,
            OwnerProofImages = ParseImageList(d.OwnerProofImagesCsv),
            TenantConfirmed = d.TenantConfirmed,
            DisputeReason = d.DisputeReason,
            TenantProofImages = ParseImageList(d.TenantProofImagesCsv),
            DisputedAt = d.DisputedAt,
            AdminAwardedRefund = d.AdminAwardedRefund,
            AdminDecisionNote = d.AdminDecisionNote,
            ResolvedAt = d.ResolvedAt,
            CreatedAt = d.CreatedAt
        }).ToList();
    }

    private static string? SerializeImageList(List<string>? urls) =>
        urls == null || urls.Count == 0
            ? null
            : string.Join("|", urls.Where(u => !string.IsNullOrWhiteSpace(u)).Select(u => u.Trim()));

    private static List<string> ParseImageList(string? csv) =>
        string.IsNullOrWhiteSpace(csv)
            ? new List<string>()
            : csv.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
}
