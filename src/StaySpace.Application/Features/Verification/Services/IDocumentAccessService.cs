using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Verification.Services;

public sealed record DocumentAccessDecision(bool IsAllowed, string? FileUrl, string? Reason = null);

public interface IDocumentAccessService
{
    Task<DocumentAccessDecision> AuthorizeTenantDocumentAsync(
        Guid documentId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default);

    Task<DocumentAccessDecision> AuthorizeTenantDocumentByFileNameAsync(
        string fileName,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default);

    Task<DocumentAccessDecision> AuthorizeOwnerKycDocumentAsync(
        Guid kycId,
        string slot,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default);
}
