using StaySpace.Application.Features.Billing.DTOs;

namespace StaySpace.Application.Features.Billing.Services;

public interface IDepositService
{
    Task<List<SecurityDepositDto>> GetTenantDepositsAsync(Guid tenantId, CancellationToken ct = default);
    Task<List<SecurityDepositDto>> GetOwnerDepositsAsync(Guid ownerId, CancellationToken ct = default);
    Task<SecurityDepositDto> EnsureOrCreateDepositAsync(Guid actorId, CreateDepositRecordDto dto, CancellationToken ct = default);
    Task<SecurityDepositDto> ProposeDeductionOrRefundAsync(Guid ownerId, Guid depositId, ProposeDepositDeductionDto dto, CancellationToken ct = default);
    Task<SecurityDepositDto> TenantRespondAsync(Guid tenantId, Guid depositId, bool acceptSettlement, OpenDepositDisputeDto? dispute = null, CancellationToken ct = default);
    Task<List<SecurityDepositDto>> GetAllForAdminAsync(CancellationToken ct = default);
    Task<SecurityDepositDto> ResolveDisputeByAdminAsync(Guid adminId, string? adminEmail, Guid depositId, ResolveDepositDisputeDto dto, CancellationToken ct = default);
}
