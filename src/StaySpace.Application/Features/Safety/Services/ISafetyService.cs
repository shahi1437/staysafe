using StaySpace.Application.Features.Safety.DTOs;

namespace StaySpace.Application.Features.Safety.Services;

public interface ISafetyService
{
    // A. Property Safety Profile
    Task<PropertySafetyProfileDto?> GetPropertySafetyProfileAsync(Guid propertyId, Guid? callerUserId = null, bool isAdmin = false, CancellationToken ct = default);
    Task<PropertySafetyProfileDto> UpsertOwnerSafetyProfileAsync(Guid propertyId, Guid ownerId, UpsertPropertySafetyProfileDto dto, CancellationToken ct = default);
    Task<List<PropertySafetyProfileDto>> GetAllSafetyProfilesForAdminAsync(string? status = null, CancellationToken ct = default);
    Task<PropertySafetyProfileDto?> ModerateSafetyProfileAsync(Guid propertyId, ModerateSafetyProfileDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);

    // C. Trusted Emergency Contacts
    Task<EmergencyContactsResponseDto> GetMyEmergencyContactsAsync(Guid userId, CancellationToken ct = default);
    Task<EmergencyContactDto> AddEmergencyContactAsync(Guid userId, UpsertEmergencyContactDto dto, CancellationToken ct = default);
    Task<EmergencyContactDto?> UpdateEmergencyContactAsync(Guid userId, Guid contactId, UpsertEmergencyContactDto dto, CancellationToken ct = default);
    Task<bool> DeleteEmergencyContactAsync(Guid userId, Guid contactId, CancellationToken ct = default);

    // D & E. Safety Check-in Timer & Shareable Link
    Task<SafetyCheckInDto> StartCheckInAsync(Guid userId, StartSafetyCheckInDto dto, CancellationToken ct = default);
    Task<SafetyCheckInDto?> ExtendCheckInAsync(Guid userId, Guid checkInId, ExtendSafetyCheckInDto dto, CancellationToken ct = default);
    Task<SafetyCheckInDto?> MarkSafeAsync(Guid userId, Guid checkInId, CancellationToken ct = default);
    Task<SafetyCheckInDto?> CancelCheckInAsync(Guid userId, Guid checkInId, CancellationToken ct = default);
    Task<bool> RevokeShareLinkAsync(Guid userId, Guid checkInId, CancellationToken ct = default);
    Task<List<SafetyCheckInDto>> GetMyCheckInsAsync(Guid userId, CancellationToken ct = default);
    Task<PublicSafetyShareDto?> GetPublicShareCheckInAsync(string rawToken, CancellationToken ct = default);

    // F & G. SOS, Overdue Escalation & Admin Incident Management
    Task<SafetyCheckInDto> TriggerSosAsync(Guid userId, TriggerSosDto dto, CancellationToken ct = default);
    Task<OverdueProcessingResultDto> ProcessOverdueCheckInsAsync(DateTime? asOfUtc = null, CancellationToken ct = default);
    Task<List<SafetyCheckInDto>> GetAdminSafetyIncidentsAsync(string? status = null, CancellationToken ct = default);
    Task<SafetyCheckInDto?> ResolveIncidentAsync(Guid checkInId, ResolveSafetyIncidentDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
    Task<List<SafetyAuditLogDto>> GetSafetyAuditLogsAsync(int limit = 100, CancellationToken ct = default);
}
