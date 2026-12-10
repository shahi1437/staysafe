using StaySpace.Application.Features.Trust.DTOs;

namespace StaySpace.Application.Features.Trust.Services;

public interface IPropertyPoliceVerificationService
{
    Task<PropertyPoliceVerificationDto> SubmitVerificationRequestAsync(Guid propertyId, Guid ownerId, SubmitPoliceVerificationDto dto, CancellationToken ct = default);
    Task<PropertyPoliceVerificationDto?> GetVerificationForOwnerOrStaffAsync(Guid propertyId, Guid callerId, bool isPoliceOrAdmin, CancellationToken ct = default);
    Task<PublicPropertyPoliceBadgeDto> GetPublicBadgeAsync(Guid propertyId, CancellationToken ct = default);
    Task<List<PropertyPoliceVerificationDto>> GetVerificationQueueAsync(string? status = null, CancellationToken ct = default);
    Task<PropertyPoliceVerificationDto?> ReviewVerificationAsync(Guid propertyId, ReviewPoliceVerificationDto dto, Guid reviewerId, string reviewerRole, string? reviewerEmail, CancellationToken ct = default);
}
