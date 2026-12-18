using StaySpace.Application.Features.Verification.DTOs;

namespace StaySpace.Application.Features.Verification.Services;

public interface ITenantComplianceService
{
    Task<TenantComplianceDto> GetMyComplianceAsync(Guid userId, CancellationToken ct = default);
    Task<TenantProfileDto> UpsertMyProfileAsync(Guid userId, UpsertTenantProfileDto dto, CancellationToken ct = default);
    Task<TenantDocumentDto> AddMyDocumentAsync(Guid userId, AddTenantDocumentDto dto, CancellationToken ct = default);
    Task<bool> DeleteMyDocumentAsync(Guid userId, Guid documentId, CancellationToken ct = default);

    // Owner Tenant Roster & Residency History (SRS FR-11)
    Task<List<TenantOccupancyHistoryDto>> GetOwnerTenantsAndHistoryAsync(Guid ownerId, CancellationToken ct = default);
    Task<TenantOccupancyHistoryDto> OwnerManualCheckInAsync(Guid ownerId, OwnerCheckInTenantDto dto, CancellationToken ct = default);
    Task<bool> OwnerCheckOutTenantAsync(Guid ownerId, Guid historyId, OwnerCheckOutDto dto, CancellationToken ct = default);
}

public interface IPolicePortalService
{
    Task<PoliceOfficerProfileDto> GetMyProfileAsync(Guid officerUserId, CancellationToken ct = default);
    Task<PoliceOfficerProfileDto> UpdateMyProfileAsync(Guid officerUserId, UpdatePoliceProfileDto dto, CancellationToken ct = default);
    Task<PoliceSearchResponseDto> SearchAsync(Guid officerUserId, PoliceSearchRequestDto dto, CancellationToken ct = default);
    Task<List<PoliceAccessLogDto>> GetAccessLogsAsync(Guid? officerUserId = null, CancellationToken ct = default);

    // Admin Oversight (Police provisioning/verification + Tenant NID moderation)
    Task<List<PoliceOfficerProfileDto>> GetAllPoliceOfficersAsync(CancellationToken ct = default);
    Task<PoliceOfficerProfileDto> CreatePoliceOfficerAsync(CreatePoliceOfficerDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
    /// <summary>Sign-in codes go to this address. The officer has to sign in again.</summary>
    Task ChangeOfficerEmailAsync(Guid profileId, string? email, Guid adminId, string? adminEmail, CancellationToken ct = default);
    Task<bool> ModeratePoliceOfficerAsync(Guid profileId, ModerateVerificationDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
    Task<List<AdminTenantVerificationDto>> GetTenantProfilesForAdminAsync(CancellationToken ct = default);
    Task<bool> ModerateTenantProfileAsync(Guid userId, ModerateVerificationDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
}
