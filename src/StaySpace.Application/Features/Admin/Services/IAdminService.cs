using StaySpace.Application.Features.Admin.DTOs;

namespace StaySpace.Application.Features.Admin.Services;

public interface IAdminService
{
    Task<PlatformAnalyticsDto> GetPlatformAnalyticsAsync(CancellationToken ct = default);
    Task<List<OwnerKycSummaryDto>> GetPendingKycOwnersAsync(CancellationToken ct = default);
    Task<bool> VerifyOwnerKycAsync(Guid ownerId, bool isApproved, string? reason = null, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default);
    Task<List<PropertyModerationDto>> GetPendingModerationPropertiesAsync(CancellationToken ct = default);
    Task<bool> ModeratePropertyAsync(Guid propertyId, bool isApproved, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default);
    Task<bool> SetPoliceVerifiedBadgeAsync(Guid propertyId, bool isPoliceVerified, int validityMonths = 12, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default);
    Task<List<SubscriptionPlanDto>> GetSubscriptionPlansAsync(CancellationToken ct = default);
    Task<bool> UpdateSubscriptionPlanAsync(Guid planId, SubscriptionPlanDto dto, Guid? actorId = null, string? actorEmail = null, CancellationToken ct = default);
}
