using StaySpace.Application.Features.Marketplace.DTOs;

namespace StaySpace.Application.Features.Marketplace.Services;

public interface IAdvertisementService
{
    Task<List<AdvertisementDto>> GetOwnerAdvertisementsAsync(Guid ownerId, CancellationToken ct = default);
    Task<List<AdvertisementDto>> GetPublicAdvertisementsAsync(CancellationToken ct = default);
    Task<List<AdvertisementDto>> GetAllAdvertisementsForAdminAsync(CancellationToken ct = default);
    Task<Guid> CreateAdvertisementAsync(Guid ownerId, CreateAdvertisementDto dto, CancellationToken ct = default);
    Task<bool> UpdateAdvertisementAsync(Guid adId, Guid ownerId, CreateAdvertisementDto dto, CancellationToken ct = default);
    Task<AdvertisementDto?> ExtendAdvertisementAsync(Guid adId, Guid ownerId, ExtendAdvertisementDto dto, CancellationToken ct = default);
    Task<Guid> CreatePendingBoostAsync(Guid adId, Guid ownerId, CreateBoostDto dto, CancellationToken ct = default);
    Task<RefundDto?> RemoveAdvertisementAndCalculateRefundAsync(Guid adId, Guid ownerId, RemoveAdvertisementDto dto, CancellationToken ct = default);
    Task<bool> ModerateAdvertisementAsync(Guid adId, bool approve, Guid adminId, string? adminEmail, CancellationToken ct = default);
    Task<List<AdvertisementPaymentDto>> GetPaymentsAsync(Guid? ownerId = null, CancellationToken ct = default);
    Task<List<RefundDto>> GetRefundsAsync(Guid? ownerId = null, CancellationToken ct = default);
    Task<bool> ProcessRefundAsync(Guid refundId, ProcessRefundDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
}
