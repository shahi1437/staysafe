using StaySpace.Application.Features.Trust.DTOs;

namespace StaySpace.Application.Features.Trust.Services;

public interface IDigitalAgreementService
{
    Task<DigitalAgreementDto> CreateAgreementAsync(Guid ownerId, CreateDigitalAgreementDto dto, CancellationToken ct = default);
    Task<DigitalAgreementDto?> UpdateDraftAgreementAsync(Guid ownerId, Guid agreementId, UpdateDigitalAgreementDto dto, CancellationToken ct = default);
    Task<List<DigitalAgreementDto>> GetMyAgreementsAsync(Guid userId, CancellationToken ct = default);
    Task<DigitalAgreementDto?> GetAgreementByIdAsync(Guid agreementId, Guid callerId, bool isAdmin, CancellationToken ct = default);

    Task<byte[]?> GenerateAgreementPdfAsync(Guid agreementId, Guid callerId, bool isAdmin, string publicVerifyBaseUrl, CancellationToken ct = default);
    Task<byte[]?> GenerateQrCodePngAsync(Guid agreementId, Guid callerId, bool isAdmin, string publicVerifyBaseUrl, CancellationToken ct = default);
    Task<PublicAgreementVerificationDto?> VerifyAgreementByQrCodeAsync(string qrCode, CancellationToken ct = default);

    Task<RequestAgreementOtpResponseDto> RequestSigningOtpAsync(Guid agreementId, Guid userId, string? clientIp, CancellationToken ct = default);
    Task<DigitalAgreementDto> VerifyOtpAndSignAsync(Guid agreementId, Guid userId, VerifyAgreementOtpDto dto, string? clientIp, CancellationToken ct = default);

    Task<DigitalAgreementDto?> CancelOrRevokeAsync(Guid agreementId, Guid actorId, string? actorEmail, bool isAdmin, string? reason, CancellationToken ct = default);
    Task<List<DigitalAgreementDto>> GetAllAgreementsForAdminAsync(string? status = null, CancellationToken ct = default);
    Task<DigitalAgreementDto?> AdminUpdateStatusAsync(Guid agreementId, UpdateAgreementStatusDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
}
