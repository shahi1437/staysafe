using StaySpace.Application.Features.Bookings.DTOs;

namespace StaySpace.Application.Features.Bookings.Services;

public interface IVacateNoticeService
{
    Task<VacateEligibilityDto> GetTenantVacateStatusAsync(Guid tenantId, CancellationToken ct = default);
    Task<VacateNoticeDto> SubmitVacateNoticeAsync(Guid tenantId, CreateVacateNoticeDto dto, CancellationToken ct = default);
    Task<bool> WithdrawVacateNoticeAsync(Guid tenantId, Guid noticeId, CancellationToken ct = default);

    Task<List<VacateNoticeDto>> GetOwnerVacateNoticesAsync(Guid ownerId, CancellationToken ct = default);
    Task<VacateNoticeDto> AcknowledgeByOwnerAsync(Guid ownerId, Guid noticeId, AcknowledgeVacateNoticeDto dto, CancellationToken ct = default);

    Task<List<VacateNoticeDto>> GetAllForAdminAsync(string? status = null, CancellationToken ct = default);
    Task<VacateNoticeDto> PublishVacateAdByAdminAsync(Guid adminId, string? adminEmail, Guid noticeId, PublishVacateAdDto dto, CancellationToken ct = default);
    Task<bool> MarkCompletedAsync(Guid actorId, Guid noticeId, CancellationToken ct = default);
}
