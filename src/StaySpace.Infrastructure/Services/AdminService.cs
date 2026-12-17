using System.Globalization;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class AdminService : IAdminService
{
    private readonly StaySpaceDbContext _context;

    public AdminService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<PlatformAnalyticsDto> GetPlatformAnalyticsAsync(CancellationToken ct = default)
    {
        var totalOwners = await _context.Users.CountAsync(u => u.Role == UserRole.Owner && !u.IsDeleted, ct);
        var totalProperties = await _context.Properties.CountAsync(p => !p.IsDeleted, ct);
        var totalActiveTenants = await _context.Seats.CountAsync(s => s.Status == SeatStatus.Occupied && !s.IsDeleted, ct);
        var totalSeats = await _context.Seats.CountAsync(s => !s.IsDeleted, ct);

        var now = DateTime.UtcNow;
        var paidAmounts = await _context.Invoices
            .Where(i => i.Month == now.Month && i.Year == now.Year && i.Status == InvoiceStatus.Paid && !i.IsDeleted)
            .Select(i => i.TotalAmount)
            .ToListAsync(ct);
        var totalRevenue = paidAmounts.Sum();

        var pendingKyc = await _context.OwnerKycDocuments
            .CountAsync(k => k.VerificationStatus == "Pending" && !k.IsDeleted, ct);

        var pendingModeration = await _context.Properties
            .CountAsync(p => !p.IsApproved && !p.IsDeleted, ct);

        double occupancyRate = totalSeats > 0 ? Math.Round(((double)totalActiveTenants / totalSeats) * 100, 1) : 0;

        // Compute real 6-month revenue trend from DB paid invoices/payments
        var startPeriod = new DateTime(now.Year, now.Month, 1).AddMonths(-5);
        var paidInvoicesInWindow = await _context.Invoices
            .AsNoTracking()
            .Where(i => i.Status == InvoiceStatus.Paid && !i.IsDeleted &&
                        (i.Year > startPeriod.Year || (i.Year == startPeriod.Year && i.Month >= startPeriod.Month)))
            .Select(i => new { i.Year, i.Month, i.TotalAmount })
            .ToListAsync(ct);

        var trend = new List<MonthlyRevenuePointDto>();
        for (int offset = 5; offset >= 0; offset--)
        {
            var dt = now.AddMonths(-offset);
            var sum = paidInvoicesInWindow
                .Where(i => i.Year == dt.Year && i.Month == dt.Month)
                .Sum(i => i.TotalAmount);

            trend.Add(new MonthlyRevenuePointDto
            {
                Month = dt.ToString("MMM yyyy", CultureInfo.InvariantCulture),
                Revenue = sum
            });
        }

        return new PlatformAnalyticsDto
        {
            TotalOwners = totalOwners,
            TotalProperties = totalProperties,
            TotalActiveTenants = totalActiveTenants,
            TotalRevenueThisMonth = totalRevenue,
            OccupancyRate = occupancyRate,
            PendingKycCount = pendingKyc,
            PendingModerationCount = pendingModeration,
            MonthlyRevenueTrend = trend
        };
    }

    public async Task<List<OwnerKycSummaryDto>> GetPendingKycOwnersAsync(CancellationToken ct = default)
    {
        return await _context.OwnerKycDocuments
            .AsNoTracking()
            .Include(k => k.User).ThenInclude(u => u.OwnedProperties)
            .OrderByDescending(k => k.CreatedAt)
            .Select(k => new OwnerKycSummaryDto
            {
                Id = k.Id,
                OwnerId = k.UserId,
                OwnerName = k.User.FullName,
                Email = k.User.Email,
                Phone = k.User.Phone,
                BusinessName = k.BusinessName,
                NidNumber = k.NidNumber,
                NidDocumentUrl = k.NidFrontImageUrl,
                NidBackDocumentUrl = k.NidBackImageUrl,
                RejectionReason = k.RejectionReason,
                PropertyCount = k.User.OwnedProperties.Count,
                VerificationStatus = k.VerificationStatus,
                SubmittedAt = k.CreatedAt
            })
            .ToListAsync(ct);
    }

    public async Task<bool> VerifyOwnerKycAsync(Guid ownerId, bool isApproved, string? reason = null, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default)
    {
        var kyc = await _context.OwnerKycDocuments
            .Include(k => k.User)
            .FirstOrDefaultAsync(k => k.UserId == ownerId, ct);

        if (kyc == null) return false;
        if (isApproved && kyc.NidFrontImageUrl == null)
            throw new ValidationException("এই মালিক এখনো NID জমা দেননি। / This owner has not sent a NID yet.");

        kyc.VerificationStatus = isApproved ? "Verified" : "Rejected";
        kyc.RejectionReason = reason;
        kyc.VerifiedAt = DateTime.UtcNow;
        kyc.User.IsVerified = isApproved;
        kyc.UpdatedAt = DateTime.UtcNow;

        _context.Notifications.Add(new Notification
        {
            UserId = ownerId,
            Title = isApproved ? "মালিক যাচাই সম্পন্ন / Owner verified" : "মালিক যাচাই হয়নি / Owner verification rejected",
            Message = isApproved
                ? "আপনার পরিচয় যাচাই হয়েছে। / Your identity has been verified."
                : $"{Text.Clip(reason, 300)} আবার NID জমা দিন। / Please send your NID again.".Trim(),
            Category = "System",
            TargetUrl = "/portal/owner/verification"
        });
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorEmail = actorEmail ?? "admin",
            Action = isApproved ? "KYC_VERIFIED" : "KYC_REJECTED",
            TargetType = "Owner",
            TargetId = ownerId.ToString(),
            Details = $"KYC {(isApproved ? "verified" : "rejected")} for {kyc.User.FullName} (NID: {kyc.NidNumber}){(string.IsNullOrWhiteSpace(reason) ? "" : $". Reason: {reason}")}"
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<PropertyModerationDto>> GetPendingModerationPropertiesAsync(CancellationToken ct = default)
    {
        return await _context.Properties
            .AsNoTracking()
            .Where(p => !p.IsDeleted)
            .Include(p => p.Owner)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new PropertyModerationDto
            {
                Id = p.Id,
                Title = p.Title,
                OwnerName = p.Owner.FullName,
                PropertyType = p.PropertyType.ToString(),
                Area = p.Area,
                City = p.City,
                CoverImageUrl = p.CoverImageUrl,
                SubmittedAt = p.CreatedAt,
                Status = p.IsApproved ? "Approved" : "Pending",
                IsPoliceVerified = p.IsPoliceVerified,
                PoliceVerifiedAt = p.PoliceVerifiedAt,
                PoliceVerificationExpiresAt = p.PoliceVerificationExpiresAt
            })
            .ToListAsync(ct);
    }

    public async Task<bool> ModeratePropertyAsync(Guid propertyId, bool isApproved, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default)
    {
        var property = await _context.Properties.FindAsync(new object[] { propertyId }, ct);
        if (property == null) return false;

        property.IsApproved = isApproved;
        // "Verified" is a promise about the owner, so it needs an owner whose identity was checked.
        property.IsVerified = isApproved && await _context.Users.AnyAsync(u => u.Id == property.OwnerId && u.IsVerified, ct);
        property.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorEmail = actorEmail ?? "admin",
            Action = isApproved ? "PROPERTY_APPROVED" : "PROPERTY_FLAGGED",
            TargetType = "Property",
            TargetId = propertyId.ToString(),
            Details = $"Property '{property.Title}' ({property.Area}, {property.City}) {(isApproved ? "approved & verified" : "flagged/unpublished")}."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> SetPoliceVerifiedBadgeAsync(
        Guid propertyId,
        bool isPoliceVerified,
        int validityMonths = 12,
        Guid? actorId = null,
        string? actorEmail = null,
        CancellationToken ct = default)
    {
        var property = await _context.Properties.FindAsync(new object[] { propertyId }, ct);
        if (property == null || property.IsDeleted) return false;

        var now = DateTime.UtcNow;
        property.IsPoliceVerified = isPoliceVerified;
        property.PoliceVerifiedAt = isPoliceVerified ? now : null;
        property.PoliceVerificationExpiresAt = isPoliceVerified ? now.AddMonths(Math.Clamp(validityMonths, 1, 36)) : null;
        property.UpdatedAt = now;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorEmail = actorEmail ?? "admin",
            Action = isPoliceVerified ? "PROPERTY_POLICE_BADGE_GRANTED" : "PROPERTY_POLICE_BADGE_REVOKED",
            TargetType = "Property",
            TargetId = propertyId.ToString(),
            Details = isPoliceVerified
                ? $"Granted non-PII Police Verified badge to '{property.Title}' until {property.PoliceVerificationExpiresAt:yyyy-MM-dd}."
                : $"Revoked Police Verified badge from '{property.Title}'."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<List<SubscriptionPlanDto>> GetSubscriptionPlansAsync(CancellationToken ct = default)
    {
        return await _context.SubscriptionPlans
            .AsNoTracking()
            .OrderBy(p => (double)p.MonthlyPrice)
            .Select(p => new SubscriptionPlanDto
            {
                Id = p.Id,
                Name = p.Name,
                MaxProperties = p.MaxProperties,
                MaxRooms = p.MaxRooms,
                MonthlyPrice = p.MonthlyPrice,
                PlatformCommissionPct = p.PlatformCommissionPct,
                IsActive = p.IsActive
            })
            .ToListAsync(ct);
    }

    public async Task<bool> UpdateSubscriptionPlanAsync(Guid planId, SubscriptionPlanDto dto, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default)
    {
        var plan = await _context.SubscriptionPlans.FindAsync(new object[] { planId }, ct);
        if (plan == null) return false;

        plan.MonthlyPrice = dto.MonthlyPrice;
        plan.MaxProperties = dto.MaxProperties;
        plan.MaxRooms = dto.MaxRooms;
        plan.PlatformCommissionPct = dto.PlatformCommissionPct;
        plan.UpdatedAt = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorEmail = actorEmail ?? "admin",
            Action = "PLAN_UPDATED",
            TargetType = "SubscriptionPlan",
            TargetId = planId.ToString(),
            Details = $"Updated {plan.Name} Tier: ৳{plan.MonthlyPrice}/mo, Max {plan.MaxProperties} props, {plan.PlatformCommissionPct}% fee."
        });

        await _context.SaveChangesAsync(ct);
        return true;
    }
}
