using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Trust.DTOs;
using StaySpace.Application.Features.Trust.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Trust;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class PropertyPoliceVerificationService : IPropertyPoliceVerificationService
{
    private readonly StaySpaceDbContext _context;

    public PropertyPoliceVerificationService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<PropertyPoliceVerificationDto> SubmitVerificationRequestAsync(
        Guid propertyId,
        Guid ownerId,
        SubmitPoliceVerificationDto dto,
        CancellationToken ct = default)
    {
        var property = await _context.Properties
            .Include(p => p.Owner)
            .FirstOrDefaultAsync(p => p.Id == propertyId && !p.IsDeleted, ct);

        if (property == null)
            throw new NotFoundException("Property not found.");
        if (property.OwnerId != ownerId)
            throw new UnauthorizedAccessException("Only the owning landlord can request police verification for this property.");

        var note = string.IsNullOrWhiteSpace(dto?.SubmissionNote) ? null : dto.SubmissionNote.Trim();
        if (note != null && note.Length > 500)
            throw new ValidationException("Submission note cannot exceed 500 characters.");

        var docUrl = string.IsNullOrWhiteSpace(dto?.PrivateDocumentUrl) ? null : dto.PrivateDocumentUrl.Trim();
        if (docUrl != null && docUrl.Length > 500)
            throw new ValidationException("Document reference URL is too long.");

        var now = DateTime.UtcNow;
        var existing = await _context.PropertyPoliceVerifications
            .FirstOrDefaultAsync(v => v.PropertyId == propertyId && !v.IsDeleted, ct);

        if (existing == null)
        {
            existing = new PropertyPoliceVerification
            {
                PropertyId = propertyId,
                Property = property,
                SubmittedByOwnerId = ownerId,
                SubmittedByOwner = property.Owner,
                Status = "PendingReview",
                SubmissionNote = note,
                PrivateDocumentUrl = docUrl,
                UpdatedAt = now
            };
            _context.PropertyPoliceVerifications.Add(existing);
        }
        else
        {
            existing.Status = "PendingReview";
            existing.SubmissionNote = note;
            if (docUrl != null) existing.PrivateDocumentUrl = docUrl;
            existing.RevokedAt = null;
            existing.RevocationReason = null;
            existing.UpdatedAt = now;
        }

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = ownerId,
            ActorEmail = property.Owner.Email,
            Action = "POLICE_VERIFICATION_SUBMITTED",
            TargetType = "PropertyPoliceVerification",
            TargetId = propertyId.ToString(),
            Details = $"Owner submitted property '{property.Title}' for police verification review."
        });

        await _context.SaveChangesAsync(ct);
        return MapDto(existing, includePrivateDoc: true);
    }

    public async Task<PropertyPoliceVerificationDto?> GetVerificationForOwnerOrStaffAsync(
        Guid propertyId,
        Guid callerId,
        bool isPoliceOrAdmin,
        CancellationToken ct = default)
    {
        var rec = await _context.PropertyPoliceVerifications
            .AsNoTracking()
            .Include(v => v.Property)
            .Include(v => v.SubmittedByOwner)
            .FirstOrDefaultAsync(v => v.PropertyId == propertyId && !v.IsDeleted && !v.Property.IsDeleted, ct);

        if (rec == null) return null;
        if (!isPoliceOrAdmin && rec.SubmittedByOwnerId != callerId)
            throw new UnauthorizedAccessException("You do not have permission to view private verification details for this property.");

        if (isPoliceOrAdmin && rec.SubmittedByOwnerId != callerId)
        {
            var isAdmin = await _context.Users.AsNoTracking().AnyAsync(u => u.Id == callerId && u.Role == StaySpace.Domain.Enums.UserRole.SuperAdmin && !u.IsDeleted, ct);
            if (!isAdmin)
            {
                var isVerifiedOfficer = await _context.PoliceOfficerProfiles.AsNoTracking()
                    .AnyAsync(p => p.UserId == callerId && p.VerificationStatus == "Verified" && !p.IsDeleted, ct);
                if (!isVerifiedOfficer)
                    throw new UnauthorizedAccessException("Only admin-verified Police Officers or SuperAdmins can view private verification evidence.");
            }
        }

        return MapDto(rec, includePrivateDoc: true);
    }

    public async Task<PublicPropertyPoliceBadgeDto> GetPublicBadgeAsync(Guid propertyId, CancellationToken ct = default)
    {
        var rec = await _context.PropertyPoliceVerifications
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.PropertyId == propertyId && !v.IsDeleted, ct);

        if (rec == null)
        {
            return new PublicPropertyPoliceBadgeDto { PropertyId = propertyId, Status = "Unverified", IsVerified = false };
        }

        var now = DateTime.UtcNow;
        bool isExpired = rec.Status == "Verified" && rec.ExpiresAt.HasValue && rec.ExpiresAt.Value < now;
        bool isVerifiedActive = rec.Status == "Verified" && !isExpired && !rec.RevokedAt.HasValue;

        // Strictly public badge ONLY — zero private docs, owner PII, or internal notes
        return new PublicPropertyPoliceBadgeDto
        {
            PropertyId = propertyId,
            Status = isExpired ? "Expired" : rec.Status,
            IsVerified = isVerifiedActive,
            IsExpired = isExpired,
            VerifiedAt = isVerifiedActive || isExpired ? rec.VerifiedAt : null,
            ExpiresAt = isVerifiedActive || isExpired ? rec.ExpiresAt : null
        };
    }

    public async Task<List<PropertyPoliceVerificationDto>> GetVerificationQueueAsync(string? status = null, CancellationToken ct = default)
    {
        var query = _context.PropertyPoliceVerifications
            .AsNoTracking()
            .Include(v => v.Property)
            .Include(v => v.SubmittedByOwner)
            .Where(v => !v.IsDeleted && !v.Property.IsDeleted);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(v => v.Status == status);

        var list = await query
            .OrderBy(v => v.Status == "PendingReview" ? 0 : 1)
            .ThenByDescending(v => v.UpdatedAt ?? v.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return list.Select(v => MapDto(v, includePrivateDoc: true)).ToList();
    }

    public async Task<PropertyPoliceVerificationDto?> ReviewVerificationAsync(
        Guid propertyId,
        ReviewPoliceVerificationDto dto,
        Guid reviewerId,
        string reviewerRole,
        string? reviewerEmail,
        CancellationToken ct = default)
    {
        if (!string.Equals(reviewerRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(reviewerRole, "Police", StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Only authorized Police officers or SuperAdmins can review property verifications.");
        }

        if (string.Equals(reviewerRole, "Police", StringComparison.OrdinalIgnoreCase))
        {
            var officer = await _context.PoliceOfficerProfiles
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.UserId == reviewerId && !p.IsDeleted, ct);
            if (officer == null || !string.Equals(officer.VerificationStatus, "Verified", StringComparison.OrdinalIgnoreCase))
                throw new UnauthorizedAccessException("Only admin-verified Police Officers may approve, reject, or revoke property verifications.");
        }

        var rec = await _context.PropertyPoliceVerifications
            .Include(v => v.Property)
            .Include(v => v.SubmittedByOwner)
            .FirstOrDefaultAsync(v => v.PropertyId == propertyId && !v.IsDeleted && !v.Property.IsDeleted, ct);

        if (rec == null) return null;

        var now = DateTime.UtcNow;
        var action = (dto?.Action ?? string.Empty).Trim().ToLowerInvariant();
        string auditAction;

        switch (action)
        {
            case "approve":
                var validityDays = Math.Clamp(dto!.ValidityDays > 0 ? dto.ValidityDays : 365, 30, 1095);
                rec.Status = "Verified";
                rec.VerifiedByUserId = reviewerId;
                rec.VerifiedByRole = reviewerRole;
                rec.VerifiedAt = now;
                rec.ExpiresAt = now.AddDays(validityDays);
                rec.ReviewNote = string.IsNullOrWhiteSpace(dto.ReviewNote) ? "Verified via StaySpace review." : dto.ReviewNote.Trim();
                rec.RevokedAt = null;
                rec.RevocationReason = null;
                rec.Property.IsVerified = true;
                auditAction = "POLICE_VERIFICATION_APPROVED";
                break;

            case "reject":
                rec.Status = "Rejected";
                rec.VerifiedByUserId = reviewerId;
                rec.VerifiedByRole = reviewerRole;
                rec.VerifiedAt = null;
                rec.ExpiresAt = null;
                rec.ReviewNote = string.IsNullOrWhiteSpace(dto?.ReviewNote) ? "Verification request rejected." : dto!.ReviewNote!.Trim();
                rec.Property.IsVerified = false;
                auditAction = "POLICE_VERIFICATION_REJECTED";
                break;

            case "revoke":
                rec.Status = "Revoked";
                rec.VerifiedByUserId = reviewerId;
                rec.VerifiedByRole = reviewerRole;
                rec.RevokedAt = now;
                rec.RevocationReason = string.IsNullOrWhiteSpace(dto?.ReviewNote) ? "Verification revoked by authority." : dto!.ReviewNote!.Trim();
                rec.ReviewNote = rec.RevocationReason;
                rec.Property.IsVerified = false;
                auditAction = "POLICE_VERIFICATION_REVOKED";
                break;

            default:
                throw new ValidationException("Action must be Approve, Reject, or Revoke.");
        }

        rec.UpdatedAt = now;

        _context.Notifications.Add(new Notification
        {
            UserId = rec.SubmittedByOwnerId,
            Title = $"Property Police Verification: {rec.Status}",
            Message = $"Your property '{rec.Property.Title}' verification status is now {rec.Status}. {rec.ReviewNote}",
            Category = "Verification",
            TargetUrl = "/portal/owner/properties",
            IsRead = false
        });

        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = reviewerId,
            ActorEmail = reviewerEmail ?? reviewerRole,
            Action = auditAction,
            TargetType = "PropertyPoliceVerification",
            TargetId = propertyId.ToString(),
            Details = $"{reviewerRole} set police verification for '{rec.Property.Title}' to {rec.Status}. Note: {rec.ReviewNote}"
        });

        await _context.SaveChangesAsync(ct);
        return MapDto(rec, includePrivateDoc: true);
    }

    private static PropertyPoliceVerificationDto MapDto(PropertyPoliceVerification v, bool includePrivateDoc)
    {
        var now = DateTime.UtcNow;
        bool isExpired = v.Status == "Verified" && v.ExpiresAt.HasValue && v.ExpiresAt.Value < now;
        bool isVerifiedActive = v.Status == "Verified" && !isExpired && !v.RevokedAt.HasValue;

        return new PropertyPoliceVerificationDto
        {
            Id = v.Id,
            PropertyId = v.PropertyId,
            PropertyTitle = v.Property?.Title ?? string.Empty,
            PropertyArea = v.Property?.Area ?? string.Empty,
            PropertyCity = v.Property?.City ?? string.Empty,
            OwnerName = v.SubmittedByOwner?.FullName ?? string.Empty,
            Status = isExpired ? "Expired" : v.Status,
            IsVerifiedActive = isVerifiedActive,
            IsExpired = isExpired,
            SubmissionNote = v.SubmissionNote,
            PrivateDocumentUrl = includePrivateDoc ? v.PrivateDocumentUrl : null,
            VerifiedByRole = v.VerifiedByRole,
            VerifiedAt = v.VerifiedAt,
            ExpiresAt = v.ExpiresAt,
            ReviewNote = v.ReviewNote,
            RevokedAt = v.RevokedAt,
            RevocationReason = v.RevocationReason,
            UpdatedAt = v.UpdatedAt ?? v.CreatedAt
        };
    }
}
