using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Verification.Services;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class DocumentAccessService : IDocumentAccessService
{
    private readonly StaySpaceDbContext _context;

    public DocumentAccessService(StaySpaceDbContext context)
    {
        _context = context;
    }

    public async Task<DocumentAccessDecision> AuthorizeTenantDocumentAsync(
        Guid documentId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var doc = await _context.TenantDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId && !d.IsDeleted, ct);

        if (doc == null)
            return new DocumentAccessDecision(false, null, "Document not found.");

        return await EvaluateTenantDocumentPolicyAsync(doc.UserId, doc.FileUrl, actorId, actorRole, ct);
    }

    public async Task<DocumentAccessDecision> AuthorizeTenantDocumentByFileNameAsync(
        string fileName,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var safeName = Path.GetFileName(fileName ?? string.Empty);
        if (string.IsNullOrWhiteSpace(safeName))
            return new DocumentAccessDecision(false, null, "Invalid document file name.");

        var suffix = "/" + safeName;
        var doc = await _context.TenantDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => !d.IsDeleted && (d.FileUrl == safeName || d.FileUrl.EndsWith(suffix)), ct);

        if (doc != null)
            return await EvaluateTenantDocumentPolicyAsync(doc.UserId, doc.FileUrl, actorId, actorRole, ct);

        // Pre-attachment upload: owner prefix "<guid32>_" allows only uploader or SuperAdmin
        if (actorRole == UserRole.SuperAdmin)
            return new DocumentAccessDecision(true, safeName);

        var expectedPrefix = $"{actorId:N}_";
        if (safeName.StartsWith(expectedPrefix, StringComparison.OrdinalIgnoreCase))
            return new DocumentAccessDecision(true, safeName);

        return new DocumentAccessDecision(false, null, "Access denied to private identity document.");
    }

    public async Task<DocumentAccessDecision> AuthorizeOwnerKycDocumentAsync(
        Guid kycId,
        string slot,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var kyc = await _context.OwnerKycDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(k => k.Id == kycId && !k.IsDeleted, ct);

        if (kyc == null)
            return new DocumentAccessDecision(false, null, "Owner KYC record not found.");

        if (actorRole != UserRole.SuperAdmin && !(actorRole == UserRole.Owner && kyc.UserId == actorId))
            return new DocumentAccessDecision(false, null, "Only SuperAdmin or the owning landlord can access KYC documents.");

        var url = (slot ?? "front").Trim().ToLowerInvariant() switch
        {
            "back" => kyc.NidBackImageUrl,
            "license" or "tradelicense" => kyc.TradeLicenseUrl,
            _ => kyc.NidFrontImageUrl
        };

        if (string.IsNullOrWhiteSpace(url))
            return new DocumentAccessDecision(false, null, "Requested KYC document slot has no uploaded file.");

        return new DocumentAccessDecision(true, url);
    }

    private async Task<DocumentAccessDecision> EvaluateTenantDocumentPolicyAsync(
        Guid documentOwnerId,
        string fileUrl,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct)
    {
        if (actorRole == UserRole.SuperAdmin || documentOwnerId == actorId)
            return new DocumentAccessDecision(true, fileUrl);

        if (actorRole == UserRole.Police)
        {
            var isVerifiedOfficer = await _context.PoliceOfficerProfiles
                .AsNoTracking()
                .AnyAsync(p => p.UserId == actorId && p.VerificationStatus == "Verified" && !p.IsDeleted, ct);

            return isVerifiedOfficer
                ? new DocumentAccessDecision(true, fileUrl)
                : new DocumentAccessDecision(false, null, "Unverified police accounts cannot access tenant KYC documents.");
        }

        if (actorRole == UserRole.Owner)
        {
            var hasRelationship = await _context.Bookings
                .AsNoTracking()
                .AnyAsync(b => b.SeekerId == documentOwnerId && b.Property.OwnerId == actorId && !b.IsDeleted, ct)
                || await _context.TenantOccupancyHistories
                .AsNoTracking()
                .AnyAsync(h => h.TenantUserId == documentOwnerId && h.Property.OwnerId == actorId && !h.IsDeleted, ct);

            return hasRelationship
                ? new DocumentAccessDecision(true, fileUrl)
                : new DocumentAccessDecision(false, null, "Landlords can only access documents of their own applicants or tenants.");
        }

        return new DocumentAccessDecision(false, null, "Unauthorized access to private identity document.");
    }
}
