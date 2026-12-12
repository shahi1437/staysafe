using StaySpace.Application.Features.Safety.DTOs;

namespace StaySpace.Application.Features.Safety.Services;

public interface ISafetyService
{
    Task<SafetyCenterStatusDto> GetMySafetyStatusAsync(Guid userId, CancellationToken ct = default);
    Task<SafetyProfileDto> UpsertSafetyProfileAsync(Guid userId, SafetyProfileDto dto, CancellationToken ct = default);
    Task<SafetyCheckInDto> StartCheckInTimerAsync(Guid userId, StartSafetyCheckInDto dto, CancellationToken ct = default);
    Task<bool> ConfirmCheckInOkAsync(Guid userId, Guid checkInId, CancellationToken ct = default);
    Task<bool> CancelCheckInAsync(Guid userId, Guid checkInId, CancellationToken ct = default);
    Task<SosAlertDto> TriggerOneTapSosAsync(Guid userId, TriggerSosDto dto, CancellationToken ct = default);
    Task<int> ProcessOverdueCheckInsAsync(Guid? scopedUserId = null, CancellationToken ct = default);

    Task<List<SosAlertDto>> GetAllAlertsForAdminAsync(CancellationToken ct = default);
    Task<bool> ResolveAlertAsync(Guid adminId, Guid alertId, string? adminNote, CancellationToken ct = default);
}
