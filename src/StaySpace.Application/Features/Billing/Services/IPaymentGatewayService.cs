using StaySpace.Application.Features.Billing.DTOs;

namespace StaySpace.Application.Features.Billing.Services;

public interface IPaymentGatewayService
{
    Task<PaymentSessionResponseDto> InitiatePaymentAsync(Guid payerId, InitiatePaymentDto dto, CancellationToken ct = default);
    Task<PaymentSessionResponseDto> InitiatePaymentAsync(Guid payerId, InitiatePaymentDto dto, string? callbackBaseUrl, CancellationToken ct = default);
    Task<PaymentVerificationResultDto> ConfirmSimulatedCheckoutAsync(Guid payerId, ConfirmSimulatedGatewayDto dto, CancellationToken ct = default);
    Task<PaymentVerificationResultDto> ProcessSignedWebhookAsync(PaymentWebhookPayloadDto payload, string signatureHeader, CancellationToken ct = default);
    Task<SslCommerzCallbackResultDto> HandleSslCommerzCallbackAsync(SslCommerzCallbackDto dto, CancellationToken ct = default);
}
