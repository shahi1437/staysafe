using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Roadmap;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class DepositDisputeService : IDepositDisputeService
{
    private readonly StaySpaceDbContext _context;

    public DepositDisputeService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<DepositLedgerDto> CreateLedgerAsync(Guid ownerId, CreateDepositLedgerDto dto, CancellationToken ct = default)
    {
        if (dto == null || dto.OriginalAmount <= 0)
            throw new ValidationException("Deposit amount must be greater than zero.");

        var prop = await _context.Properties.Include(p => p.Owner).FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct);
        if (prop == null) throw new NotFoundException("Property not found.");
        if (prop.OwnerId != ownerId) throw new UnauthorizedAccessException("Only the property owner can record a deposit ledger.");

        Guid tenantId;
        if (dto.TenantId.HasValue && dto.TenantId.Value != Guid.Empty)
        {
            tenantId = dto.TenantId.Value;
        }
        else if (!string.IsNullOrWhiteSpace(dto.TenantEmail))
        {
            var emailNorm = dto.TenantEmail.Trim().ToLowerInvariant();
            var t = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email.ToLower() == emailNorm && !u.IsDeleted, ct);
            if (t == null) throw new ValidationException("No registered tenant found for that email.");
            tenantId = t.Id;
        }
        else
        {
            throw new ValidationException("TenantId or TenantEmail is required.");
        }

        var ledger = new DepositLedger
        {
            PropertyId = dto.PropertyId,
            BookingId = dto.BookingId,
            OwnerId = ownerId,
            TenantId = tenantId,
            OriginalAmount = dto.OriginalAmount,
            CurrentHeldAmount = dto.OriginalAmount,
            TotalDeducted = 0,
            TotalRefunded = 0,
            Status = "Held"
        };

        _context.DepositLedgers.Add(ledger);
        _context.DepositLedgerEntries.Add(new DepositLedgerEntry
        {
            DepositLedgerId = ledger.Id,
            ActorId = ownerId,
            EntryType = "InitialHold",
            Amount = dto.OriginalAmount,
            Reason = string.IsNullOrWhiteSpace(dto.Note) ? "Initial security deposit recorded." : dto.Note.Trim()
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = prop.Owner.Email,
            Action = "DEPOSIT_LEDGER_CREATED",
            TargetType = "DepositLedger",
            TargetId = ledger.Id.ToString(),
            Details = $"Recorded security deposit ledger of BDT {dto.OriginalAmount:N2} for '{prop.Title}'."
        });

        await _context.SaveChangesAsync(ct);
        var list = await GetMyLedgersAsync(ownerId, ct);
        return list.First(l => l.Id == ledger.Id);
    }

    public async Task<List<DepositLedgerDto>> GetMyLedgersAsync(Guid userId, CancellationToken ct = default)
    {
        var ledgers = await _context.DepositLedgers
            .AsNoTracking()
            .Include(l => l.Property)
            .Include(l => l.Owner)
            .Include(l => l.Tenant)
            .Where(l => !l.IsDeleted && (l.OwnerId == userId || l.TenantId == userId))
            .OrderByDescending(l => l.CreatedAt)
            .Take(50)
            .ToListAsync(ct);

        var ids = ledgers.Select(l => l.Id).ToList();
        var entries = await _context.DepositLedgerEntries
            .AsNoTracking()
            .Where(e => ids.Contains(e.DepositLedgerId) && !e.IsDeleted)
            .OrderBy(e => e.CreatedAt)
            .ToListAsync(ct);

        var disputes = await _context.DepositDisputes
            .AsNoTracking()
            .Where(d => ids.Contains(d.DepositLedgerId) && !d.IsDeleted)
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync(ct);

        return ledgers.Select(l => new DepositLedgerDto
        {
            Id = l.Id,
            PropertyId = l.PropertyId,
            PropertyTitle = l.Property.Title,
            OwnerId = l.OwnerId,
            OwnerName = l.Owner.FullName,
            TenantId = l.TenantId,
            TenantName = l.Tenant.FullName,
            OriginalAmount = l.OriginalAmount,
            CurrentHeldAmount = l.CurrentHeldAmount,
            TotalDeducted = l.TotalDeducted,
            TotalRefunded = l.TotalRefunded,
            Status = l.Status,
            CreatedAt = l.CreatedAt,
            Entries = entries.Where(e => e.DepositLedgerId == l.Id).Select(e => new DepositLedgerEntryDto
            {
                Id = e.Id,
                EntryType = e.EntryType,
                Amount = e.Amount,
                Reason = e.Reason,
                EvidenceImageUrl = e.EvidenceImageUrl,
                CreatedAt = e.CreatedAt
            }).ToList(),
            Disputes = disputes.Where(d => d.DepositLedgerId == l.Id).Select(d => new DepositDisputeDto
            {
                Id = d.Id,
                DepositLedgerId = d.DepositLedgerId,
                PropertyTitle = l.Property.Title,
                Reason = d.Reason,
                EvidenceImageUrl = d.EvidenceImageUrl,
                Status = d.Status,
                ResolutionNote = d.ResolutionNote,
                CreatedAt = d.CreatedAt,
                ResolvedAt = d.ResolvedAt
            }).ToList()
        }).ToList();
    }

    public async Task<DepositLedgerDto?> RecordOwnerActionAsync(Guid ledgerId, Guid ownerId, RecordDepositActionDto dto, CancellationToken ct = default)
    {
        if (dto == null || dto.Amount <= 0 || string.IsNullOrWhiteSpace(dto.Reason))
            throw new ValidationException("Valid positive amount and reason are required.");

        var ledger = await _context.DepositLedgers.FirstOrDefaultAsync(l => l.Id == ledgerId && !l.IsDeleted, ct);
        if (ledger == null) return null;
        if (ledger.OwnerId != ownerId)
            throw new UnauthorizedAccessException("Only the owning landlord can record deductions or refunds on this deposit ledger.");

        if (dto.Amount > ledger.CurrentHeldAmount)
            throw new ValidationException($"Amount (BDT {dto.Amount:N2}) exceeds remaining held deposit (BDT {ledger.CurrentHeldAmount:N2}).");

        var isDeduction = dto.EntryType.Equals("Deduction", StringComparison.OrdinalIgnoreCase);
        var isRefund = dto.EntryType.Equals("Refund", StringComparison.OrdinalIgnoreCase);
        if (!isDeduction && !isRefund)
            throw new ValidationException("EntryType must be Deduction or Refund.");

        ledger.CurrentHeldAmount -= dto.Amount;
        if (isDeduction) ledger.TotalDeducted += dto.Amount;
        else ledger.TotalRefunded += dto.Amount;

        if (ledger.Status != "Disputed")
        {
            ledger.Status = ledger.CurrentHeldAmount == 0 ? "Refunded" : "PartiallyRefunded";
        }
        ledger.UpdatedAt = DateTime.UtcNow;

        _context.DepositLedgerEntries.Add(new DepositLedgerEntry
        {
            DepositLedgerId = ledger.Id,
            ActorId = ownerId,
            EntryType = isDeduction ? "Deduction" : "Refund",
            Amount = dto.Amount,
            Reason = dto.Reason.Trim(),
            EvidenceImageUrl = string.IsNullOrWhiteSpace(dto.EvidenceImageUrl) ? null : dto.EvidenceImageUrl.Trim()
        });

        _context.Notifications.Add(new Notification
        {
            UserId = ledger.TenantId,
            Title = $"Deposit Ledger Updated ({(isDeduction ? "Deduction" : "Refund")})",
            Message = $"BDT {dto.Amount:N2} recorded: {dto.Reason.Trim()}. Remaining held: BDT {ledger.CurrentHeldAmount:N2}.",
            Category = "Deposit",
            TargetUrl = "/portal/tenant/deposits",
            IsRead = false
        });

        await _context.SaveChangesAsync(ct);
        var list = await GetMyLedgersAsync(ownerId, ct);
        return list.First(l => l.Id == ledger.Id);
    }

    public async Task<DepositDisputeDto> OpenDisputeAsync(Guid ledgerId, Guid userId, OpenDepositDisputeDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Reason))
            throw new ValidationException("Dispute reason is required.");

        var ledger = await _context.DepositLedgers.Include(l => l.Property).FirstOrDefaultAsync(l => l.Id == ledgerId && !l.IsDeleted, ct);
        if (ledger == null) throw new NotFoundException("Deposit ledger not found.");
        if (ledger.TenantId != userId && ledger.OwnerId != userId)
            throw new UnauthorizedAccessException("Only the tenant or owner on this ledger can open a dispute.");

        var dispute = new DepositDispute
        {
            DepositLedgerId = ledger.Id,
            OpenedByUserId = userId,
            Reason = dto.Reason.Trim(),
            EvidenceImageUrl = string.IsNullOrWhiteSpace(dto.EvidenceImageUrl) ? null : dto.EvidenceImageUrl.Trim(),
            Status = "Open"
        };
        ledger.Status = "Disputed";
        ledger.UpdatedAt = DateTime.UtcNow;

        _context.DepositDisputes.Add(dispute);
        _context.DepositLedgerEntries.Add(new DepositLedgerEntry
        {
            DepositLedgerId = ledger.Id,
            ActorId = userId,
            EntryType = "DisputeOpened",
            Amount = 0,
            Reason = $"Dispute opened: {dto.Reason.Trim()}",
            EvidenceImageUrl = dispute.EvidenceImageUrl
        });

        await _context.SaveChangesAsync(ct);

        return new DepositDisputeDto
        {
            Id = dispute.Id,
            DepositLedgerId = ledger.Id,
            PropertyTitle = ledger.Property.Title,
            Reason = dispute.Reason,
            EvidenceImageUrl = dispute.EvidenceImageUrl,
            Status = dispute.Status,
            CreatedAt = dispute.CreatedAt
        };
    }

    public async Task<List<DepositDisputeDto>> GetAdminDisputesAsync(string? status = null, CancellationToken ct = default)
    {
        var query = _context.DepositDisputes
            .AsNoTracking()
            .Include(d => d.DepositLedger).ThenInclude(l => l.Property)
            .Where(d => !d.IsDeleted);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(d => d.Status == status);

        var list = await query.OrderByDescending(d => d.CreatedAt).Take(100).ToListAsync(ct);
        return list.Select(d => new DepositDisputeDto
        {
            Id = d.Id,
            DepositLedgerId = d.DepositLedgerId,
            PropertyTitle = d.DepositLedger.Property.Title,
            Reason = d.Reason,
            EvidenceImageUrl = d.EvidenceImageUrl,
            Status = d.Status,
            ResolutionNote = d.ResolutionNote,
            CreatedAt = d.CreatedAt,
            ResolvedAt = d.ResolvedAt
        }).ToList();
    }

    public async Task<DepositDisputeDto?> ResolveDisputeAsync(Guid disputeId, ResolveDepositDisputeDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.ResolutionNote))
            throw new ValidationException("Resolution note is required.");

        var dispute = await _context.DepositDisputes
            .Include(d => d.DepositLedger).ThenInclude(l => l.Property)
            .FirstOrDefaultAsync(d => d.Id == disputeId && !d.IsDeleted, ct);
        if (dispute == null) return null;

        var now = DateTime.UtcNow;
        dispute.Status = "Resolved";
        dispute.ResolvedByAdminId = adminId;
        dispute.ResolutionNote = dto.ResolutionNote.Trim();
        dispute.ResolvedAt = now;
        dispute.UpdatedAt = now;

        var ledger = dispute.DepositLedger;
        ledger.Status = ledger.CurrentHeldAmount == 0 ? "Refunded" : "Held";
        ledger.UpdatedAt = now;

        _context.DepositLedgerEntries.Add(new DepositLedgerEntry
        {
            DepositLedgerId = ledger.Id,
            ActorId = adminId,
            EntryType = "AdminMediation",
            Amount = dto.AdjustedRefundAmount ?? 0,
            Reason = $"Admin mediation resolved: {dispute.ResolutionNote}"
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = "DEPOSIT_DISPUTE_RESOLVED",
            TargetType = "DepositDispute",
            TargetId = dispute.Id.ToString(),
            Details = $"SuperAdmin resolved deposit dispute for '{ledger.Property.Title}': {dispute.ResolutionNote}"
        });

        await _context.SaveChangesAsync(ct);
        return new DepositDisputeDto
        {
            Id = dispute.Id,
            DepositLedgerId = ledger.Id,
            PropertyTitle = ledger.Property.Title,
            Reason = dispute.Reason,
            EvidenceImageUrl = dispute.EvidenceImageUrl,
            Status = dispute.Status,
            ResolutionNote = dispute.ResolutionNote,
            CreatedAt = dispute.CreatedAt,
            ResolvedAt = dispute.ResolvedAt
        };
    }

    public async Task<bool> SaveWebPushSubscriptionAsync(Guid userId, UpsertWebPushSubscriptionDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Endpoint) || string.IsNullOrWhiteSpace(dto.P256dh) || string.IsNullOrWhiteSpace(dto.Auth))
            throw new ValidationException("Valid Web Push endpoint, p256dh, and auth keys are required.");

        var existing = await _context.WebPushSubscriptions
            .FirstOrDefaultAsync(s => s.UserId == userId && s.Endpoint == dto.Endpoint.Trim() && !s.IsDeleted, ct);
        if (existing == null)
        {
            _context.WebPushSubscriptions.Add(new WebPushSubscription
            {
                UserId = userId,
                Endpoint = dto.Endpoint.Trim(),
                P256dh = dto.P256dh.Trim(),
                Auth = dto.Auth.Trim(),
                IsActive = true
            });
        }
        else
        {
            existing.P256dh = dto.P256dh.Trim();
            existing.Auth = dto.Auth.Trim();
            existing.IsActive = true;
            existing.UpdatedAt = DateTime.UtcNow;
        }
        await _context.SaveChangesAsync(ct);
        return true;
    }
}
