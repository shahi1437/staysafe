using StaySpace.Application.Features.Verification.DTOs;

namespace StaySpace.Application.Features.Verification.Services;

public interface IOwnerVerificationService
{
    Task<OwnerVerificationDto> GetMineAsync(Guid userId, CancellationToken ct = default);
    Task<OwnerVerificationDto> SubmitNidAsync(Guid userId, SubmitOwnerNidDto dto, CancellationToken ct = default);
}
