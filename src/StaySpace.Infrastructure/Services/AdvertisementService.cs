using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Marketplace.DTOs;
using StaySpace.Application.Features.Marketplace.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Marketplace;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class AdvertisementService : IAdvertisementService
{
    private readonly StaySpaceDbContext _context;

    public AdvertisementService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<List<AdvertisementDto>> GetOwnerAdvertisementsAsync(Guid ownerId, CancellationToken ct = default)
    {
        var ads = await _context.Advertisements
            .AsNoTracking()
            .Where(a => a.OwnerId == ownerId && !a.IsDeleted)
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync(ct);

        return ads.Select(MapToDto).ToList();
    }

    public async Task<List<AdvertisementDto>> GetPublicAdvertisementsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var ads = await _context.Advertisements
            .AsNoTracking()
            .Where(a => !a.IsDeleted && a.Status == "Active" && a.IsApprovedByAdmin && a.EndDate >= now)
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .OrderByDescending(a => a.IsBoosted && (!a.BoostExpiresAt.HasValue || a.BoostExpiresAt >= now))
            .ThenByDescending(a => a.IsBoosted && (!a.BoostExpiresAt.HasValue || a.BoostExpiresAt >= now) ? a.BoostPriority : 0)
            .ThenByDescending(a => a.CreatedAt)
            .ToListAsync(ct);

        return ads.Select(MapToDto).ToList();
    }

    public async Task<List<AdvertisementDto>> GetAllAdvertisementsForAdminAsync(CancellationToken ct = default)
    {
        var ads = await _context.Advertisements
            .AsNoTracking()
            .Where(a => !a.IsDeleted)
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync(ct);

        return ads.Select(MapToDto).ToList();
    }

    public async Task<Guid> CreateAdvertisementAsync(Guid ownerId, CreateAdvertisementDto dto, CancellationToken ct = default)
    {
        var property = await _context.Properties
            .FirstOrDefaultAsync(p => p.Id == dto.PropertyId && p.OwnerId == ownerId && !p.IsDeleted, ct);

        if (property == null)
            throw new NotFoundException("Property not found or access denied.");

        if (dto.MonthlyRent < 0 || dto.GasBill < 0 || dto.WaterBill < 0 || dto.SecurityDeposit < 0)
            throw new ValidationException("Advertisement rent, utility bills, and deposit cannot be negative.");

        var duration = Math.Clamp(dto.DurationDays, 7, 365);
        var now = DateTime.UtcNow;

        var ad = new Advertisement
        {
            PropertyId = property.Id,
            OwnerId = ownerId,
            Title = string.IsNullOrWhiteSpace(dto.Title) ? property.Title : dto.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(dto.Description) ? property.Description : dto.Description.Trim(),
            MonthlyRent = dto.MonthlyRent > 0 ? dto.MonthlyRent : property.BaseRent,
            GasBill = dto.GasBill,
            WaterBill = dto.WaterBill,
            SecurityDeposit = dto.SecurityDeposit,
            TermsAndConditions = dto.TermsAndConditions?.Trim(),
            DurationDays = duration,
            PackageFee = 0m,
            StartDate = now,
            EndDate = now.AddDays(duration),
            Status = "PendingModeration",
            IsApprovedByAdmin = false
        };

        _context.Advertisements.Add(ad);

        var owner = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == ownerId, ct);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = owner?.Email ?? ownerId.ToString(),
            Action = "AD_CREATED",
            TargetType = "Advertisement",
            TargetId = ad.Id.ToString(),
            Details = $"Created free ad '{ad.Title}' for {duration} days. Pending Admin moderation."
        });

        await _context.SaveChangesAsync(ct);
        return ad.Id;
    }

    public async Task<bool> UpdateAdvertisementAsync(Guid adId, Guid ownerId, CreateAdvertisementDto dto, CancellationToken ct = default)
    {
        var ad = await _context.Advertisements
            .FirstOrDefaultAsync(a => a.Id == adId && a.OwnerId == ownerId && !a.IsDeleted, ct);

        if (ad == null) return false;
        if (ad.Status == "Removed")
            throw new ValidationException("Cannot edit a removed advertisement.");
        if (string.IsNullOrWhiteSpace(dto.Title))
            throw new ValidationException("Advertisement title is required.");
        if (dto.MonthlyRent < 0 || dto.GasBill < 0 || dto.WaterBill < 0 || dto.SecurityDeposit < 0)
            throw new ValidationException("Advertisement rent, utility bills, and deposit cannot be negative.");

        ad.Title = dto.Title.Trim();
        ad.Description = dto.Description.Trim();
        ad.MonthlyRent = dto.MonthlyRent;
        ad.GasBill = dto.GasBill;
        ad.WaterBill = dto.WaterBill;
        ad.SecurityDeposit = dto.SecurityDeposit;
        ad.TermsAndConditions = dto.TermsAndConditions?.Trim();
        ad.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<AdvertisementDto?> ExtendAdvertisementAsync(Guid adId, Guid ownerId, ExtendAdvertisementDto dto, CancellationToken ct = default)
    {
        var ad = await _context.Advertisements
            .Include(a => a.Property)
            .Include(a => a.Owner)
            .FirstOrDefaultAsync(a => a.Id == adId && a.OwnerId == ownerId && !a.IsDeleted, ct);

        if (ad == null) return null;
        if (ad.Status == "Removed" || ad.Status == "Rejected")
            throw new ValidationException($"Cannot extend an advertisement with status '{ad.Status}'.");

        var now = DateTime.UtcNow;
        var addDays = Math.Clamp(dto.AdditionalDays, 1, 180);
        var baseEnd = ad.EndDate > now ? ad.EndDate : now;
        ad.EndDate = baseEnd.AddDays(addDays);
        ad.DurationDays += addDays;
        if ((ad.Status == "Expired" || ad.EndDate > now) && ad.IsApprovedByAdmin && ad.Status != "Removed" && ad.Status != "Rejected")
            ad.Status = "Active";
        ad.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = ad.Owner?.Email ?? ownerId.ToString(),
            Action = "AD_EXTENDED",
            TargetType = "Advertisement",
            TargetId = ad.Id.ToString(),
            Details = $"Extended ad '{ad.Title}' by {addDays} days until {ad.EndDate:yyyy-MM-dd}."
        });

        await _context.SaveChangesAsync(ct);
        return MapToDto(ad);
    }

    public async Task<Guid> CreatePendingBoostAsync(Guid adId, Guid ownerId, CreateBoostDto dto, CancellationToken ct = default)
    {
        var ad = await _context.Advertisements
            .FirstOrDefaultAsync(a => a.Id == adId && a.OwnerId == ownerId && !a.IsDeleted, ct);

        if (ad == null)
            throw new NotFoundException("Advertisement not found or access denied.");

        if (ad.Status == "Removed" || ad.Status == "Rejected")
            throw new ValidationException($"Cannot boost an advertisement with status '{ad.Status}'.");

        var (days, cost, priority) = dto.BoostPlanName switch
        {
            "Featured Banner" or "14 Days Banner" => (14, 899m, 20),
            "Top National" or "30 Days Featured" => (30, 1499m, 30),
            _ => (Math.Clamp(dto.BoostDays > 0 ? dto.BoostDays : 7, 3, 30), 299m, 10)
        };

        var now = DateTime.UtcNow;
        var boost = new AdvertisementBoost
        {
            AdvertisementId = ad.Id,
            OwnerId = ownerId,
            BoostPlanName = dto.BoostPlanName,
            BoostDays = days,
            PriorityScore = priority,
            TotalCost = cost,
            StartDate = now,
            EndDate = now.AddDays(days),
            IsPaid = false,
            IsActive = false
        };

        _context.AdvertisementBoosts.Add(boost);
        await _context.SaveChangesAsync(ct);
        return boost.Id;
    }

    public async Task<RefundDto?> RemoveAdvertisementAndCalculateRefundAsync(Guid adId, Guid ownerId, RemoveAdvertisementDto dto, CancellationToken ct = default)
    {
        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        var ad = await _context.Advertisements
            .Include(a => a.Payments)
            .Include(a => a.Boosts)
            .Include(a => a.Owner)
            .FirstOrDefaultAsync(a => a.Id == adId && a.OwnerId == ownerId && !a.IsDeleted, ct);

        if (ad == null) return null;
        if (ad.Status == "Removed")
            throw new ValidationException("Advertisement has already been removed.");

        var totalPaid = ad.Payments.Sum(p => p.Amount);
        var now = DateTime.UtcNow;

        // Calculate remaining paid duration pro-rata
        var effectiveEnd = ad.BoostExpiresAt.HasValue && ad.BoostExpiresAt > ad.EndDate
            ? ad.BoostExpiresAt.Value
            : ad.EndDate;
        var totalDays = Math.Max(1, (int)Math.Ceiling((effectiveEnd - ad.StartDate).TotalDays));
        var remainingDays = Math.Max(0, (int)Math.Floor((effectiveEnd - now).TotalDays));
        var usedDays = Math.Clamp(totalDays - remainingDays, 0, totalDays);
        var refundAmount = totalPaid > 0 && remainingDays > 0
            ? Math.Round(totalPaid * remainingDays / totalDays, 2)
            : 0m;

        ad.Status = "Removed";
        ad.IsBoosted = false;
        ad.UpdatedAt = now;

        foreach (var b in ad.Boosts.Where(b => b.IsActive))
        {
            b.IsActive = false;
            b.UpdatedAt = now;
        }

        var refund = new Refund
        {
            AdvertisementId = ad.Id,
            OwnerId = ownerId,
            TotalPaidAmount = totalPaid,
            TotalDays = totalDays,
            UsedDays = usedDays,
            RemainingDays = remainingDays,
            RefundAmount = refundAmount,
            Status = refundAmount > 0 ? "Pending" : "Processed",
            Reason = dto.Reason,
            ProcessedAt = refundAmount > 0 ? null : now,
            AdminNote = refundAmount > 0 ? "Awaiting Admin refund disbursement" : "No refundable paid balance remaining"
        };

        _context.Refunds.Add(refund);
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = ad.Owner?.Email ?? ownerId.ToString(),
            Action = "AD_REMOVED_REFUND_CREATED",
            TargetType = "Refund",
            TargetId = refund.Id.ToString(),
            Details = $"Removed ad '{ad.Title}' early ({remainingDays}/{totalDays} days unused). Refund calculated: ৳{refundAmount:N2}."
        });

        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return new RefundDto
        {
            Id = refund.Id,
            AdvertisementId = ad.Id,
            AdvertisementTitle = ad.Title,
            OwnerId = ownerId,
            TotalPaidAmount = totalPaid,
            TotalDays = totalDays,
            UsedDays = usedDays,
            RemainingDays = remainingDays,
            RefundAmount = refundAmount,
            Status = refund.Status,
            Reason = refund.Reason,
            CreatedAt = refund.CreatedAt,
            ProcessedAt = refund.ProcessedAt,
            AdminNote = refund.AdminNote
        };
    }

    public async Task<bool> ModerateAdvertisementAsync(Guid adId, bool approve, Guid adminId, string? adminEmail, CancellationToken ct = default)
    {
        var ad = await _context.Advertisements
            .Include(a => a.Boosts)
            .FirstOrDefaultAsync(a => a.Id == adId && !a.IsDeleted, ct);

        if (ad == null) return false;

        if (ad.Status == "Removed")
            throw new ValidationException("Cannot moderate a removed advertisement.");

        var now = DateTime.UtcNow;
        ad.IsApprovedByAdmin = approve;
        ad.Status = approve ? "Active" : "Rejected";
        ad.UpdatedAt = now;

        if (approve)
        {
            // Activate any paid boost that was queued while awaiting SuperAdmin moderation
            var queuedBoost = ad.Boosts
                .Where(b => !b.IsDeleted && b.IsPaid && !b.IsActive)
                .OrderByDescending(b => b.PriorityScore)
                .ThenByDescending(b => b.CreatedAt)
                .FirstOrDefault();

            if (queuedBoost != null)
            {
                queuedBoost.IsActive = true;
                queuedBoost.StartDate = now;
                queuedBoost.EndDate = now.AddDays(queuedBoost.BoostDays);
                queuedBoost.UpdatedAt = now;

                ad.IsBoosted = true;
                ad.BoostPriority = queuedBoost.PriorityScore;
                ad.BoostExpiresAt = queuedBoost.EndDate;
            }
        }
        else
        {
            ad.IsBoosted = false;
            ad.BoostPriority = 0;
            foreach (var activeBoost in ad.Boosts.Where(b => b.IsActive))
            {
                activeBoost.IsActive = false;
                activeBoost.UpdatedAt = now;
            }
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = approve ? "AD_APPROVED" : "AD_REJECTED",
            TargetType = "Advertisement",
            TargetId = ad.Id.ToString(),
            Details = $"Advertisement '{ad.Title}' {(approve ? "approved and published" : "rejected")}."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<AdvertisementPaymentDto>> GetPaymentsAsync(Guid? ownerId = null, CancellationToken ct = default)
    {
        var query = _context.AdvertisementPayments
            .AsNoTracking()
            .Where(p => !p.IsDeleted)
            .Include(p => p.Advertisement)
            .AsQueryable();

        if (ownerId.HasValue)
            query = query.Where(p => p.PayerId == ownerId.Value);

        return await query
            .OrderByDescending(p => p.PaidAt)
            .Select(p => new AdvertisementPaymentDto
            {
                Id = p.Id,
                AdvertisementId = p.AdvertisementId,
                AdvertisementTitle = p.Advertisement.Title,
                PaymentType = p.PaymentType,
                Amount = p.Amount,
                PaymentMethod = p.PaymentMethod,
                TransactionId = p.TransactionId,
                ReceiptNumber = p.ReceiptNumber,
                PaidAt = p.PaidAt
            })
            .ToListAsync(ct);
    }

    public async Task<List<RefundDto>> GetRefundsAsync(Guid? ownerId = null, CancellationToken ct = default)
    {
        var query = _context.Refunds
            .AsNoTracking()
            .Where(r => !r.IsDeleted)
            .Include(r => r.Advertisement)
            .AsQueryable();

        if (ownerId.HasValue)
            query = query.Where(r => r.OwnerId == ownerId.Value);

        return await query
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new RefundDto
            {
                Id = r.Id,
                AdvertisementId = r.AdvertisementId,
                AdvertisementTitle = r.Advertisement.Title,
                OwnerId = r.OwnerId,
                TotalPaidAmount = r.TotalPaidAmount,
                TotalDays = r.TotalDays,
                UsedDays = r.UsedDays,
                RemainingDays = r.RemainingDays,
                RefundAmount = r.RefundAmount,
                Status = r.Status,
                Reason = r.Reason,
                CreatedAt = r.CreatedAt,
                ProcessedAt = r.ProcessedAt,
                AdminNote = r.AdminNote
            })
            .ToListAsync(ct);
    }

    public async Task<bool> ProcessRefundAsync(Guid refundId, ProcessRefundDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default)
    {
        var refund = await _context.Refunds
            .Include(r => r.Advertisement)
            .FirstOrDefaultAsync(r => r.Id == refundId && !r.IsDeleted, ct);

        if (refund == null) return false;
        if (!string.Equals(refund.Status, "Pending", StringComparison.OrdinalIgnoreCase))
            throw new ValidationException($"Refund has already been finalized as '{refund.Status}'.");

        refund.Status = dto.Status == "Rejected" ? "Rejected" : "Processed";
        refund.ProcessedByAdminId = adminId;
        refund.ProcessedAt = DateTime.UtcNow;
        refund.AdminNote = dto.AdminNote ?? $"Disbursed ৳{refund.RefundAmount:N2} by Admin.";
        refund.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = adminId,
            ActorEmail = adminEmail ?? "admin",
            Action = refund.Status == "Processed" ? "REFUND_PROCESSED" : "REFUND_REJECTED",
            TargetType = "Refund",
            TargetId = refund.Id.ToString(),
            Details = $"Refund {refund.Status} for '{refund.Advertisement.Title}' (৳{refund.RefundAmount:N2})."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    private static AdvertisementDto MapToDto(Advertisement a)
    {
        var now = DateTime.UtcNow;
        var remaining = Math.Max(0, (int)Math.Ceiling((a.EndDate - now).TotalDays));
        var effectiveStatus = string.Equals(a.Status, "Active", StringComparison.OrdinalIgnoreCase) && a.EndDate < now
            ? "Expired"
            : a.Status;
        var isBoostActive = a.IsBoosted && (!a.BoostExpiresAt.HasValue || a.BoostExpiresAt >= now);

        return new AdvertisementDto
        {
            Id = a.Id,
            PropertyId = a.PropertyId,
            PropertyTitle = a.Property?.Title ?? "Property",
            PropertyArea = a.Property?.Area ?? string.Empty,
            PropertyCity = a.Property?.City ?? string.Empty,
            CoverImageUrl = a.Property?.CoverImageUrl,
            OwnerId = a.OwnerId,
            OwnerName = a.Owner?.FullName ?? "Owner",
            Title = a.Title,
            Description = a.Description,
            MonthlyRent = a.MonthlyRent,
            GasBill = a.GasBill,
            WaterBill = a.WaterBill,
            SecurityDeposit = a.SecurityDeposit,
            TermsAndConditions = a.TermsAndConditions,
            DurationDays = a.DurationDays,
            PackageFee = a.PackageFee,
            StartDate = a.StartDate,
            EndDate = a.EndDate,
            RemainingDays = remaining,
            Status = effectiveStatus,
            IsApprovedByAdmin = a.IsApprovedByAdmin,
            IsBoosted = isBoostActive,
            BoostExpiresAt = a.BoostExpiresAt,
            BoostPriority = isBoostActive ? a.BoostPriority : 0,
            CreatedAt = a.CreatedAt
        };
    }
}
