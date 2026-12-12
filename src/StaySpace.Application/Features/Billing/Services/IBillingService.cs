using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Domain.Enums;

namespace StaySpace.Application.Features.Billing.Services;

public interface IBillingService
{
    Task<List<InvoiceDto>> GetTenantInvoicesAsync(Guid tenantId, CancellationToken ct = default);
    Task<List<InvoiceDto>> GetOwnerInvoicesAsync(Guid ownerId, CancellationToken ct = default);
    Task<bool> RecordCashPaymentAsync(Guid ownerId, RecordCashPaymentDto dto, CancellationToken ct = default);
    Task<bool> ProcessOnlinePaymentAsync(Guid tenantId, Guid invoiceId, PaymentMethod method, CancellationToken ct = default);
    Task<RentalAgreementDto?> GetActiveTenantAgreementAsync(Guid tenantId, CancellationToken ct = default);
    Task<bool> SignAgreementAsync(Guid agreementId, Guid actorId, bool isOwner, string? updatedTerms = null, CancellationToken ct = default);
    Task<bool> SignAgreementWithAuditAsync(Guid agreementId, Guid actorId, bool isOwner, string? updatedTerms, string? clientIp, bool signedViaEmailOtp, CancellationToken ct = default);
    Task<AgreementVerificationResultDto> VerifyAgreementByCodeAsync(string verificationCode, CancellationToken ct = default);
    Task<int> GenerateMonthlyInvoicesAsync(Guid? ownerId = null, decimal utilityAmount = 0, CancellationToken ct = default);
    Task<RentReminderRunResultDto> EnsureMonthlyRentCycleAndAlertsAsync(Guid? tenantId = null, Guid? ownerId = null, bool simulateWindow = false, DateTime? asOfDhakaTime = null, CancellationToken ct = default);
    Task<RentCycleAlertStatusDto> GetTenantRentAlertStatusAsync(Guid tenantId, DateTime? asOfDhakaTime = null, CancellationToken ct = default);
}
