using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class PaymentsController : ControllerBase
{
    private readonly IPaymentGatewayService _gatewayService;

    public PaymentsController(IPaymentGatewayService gatewayService)
    {
        _gatewayService = gatewayService;
    }

    [HttpPost("initiate")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Initiate a verified payment checkout session (bKash / Nagad / SSLCommerz / Card)")]
    [ProducesResponseType(typeof(ApiResponse<PaymentSessionResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Initiate([FromBody] InitiatePaymentDto dto, CancellationToken ct)
    {
        var payerId = User.GetUserId();
        var session = await _gatewayService.InitiatePaymentAsync(payerId, dto, ct);
        return Ok(ApiResponse<PaymentSessionResponseDto>.Success(session, "Checkout session initialized."));
    }

    [HttpPost("gateway-confirm")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Confirm simulated gateway checkout (OTP/PIN) and dispatch HMAC-signed webhook verification")]
    [ProducesResponseType(typeof(ApiResponse<PaymentVerificationResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ConfirmSimulated([FromBody] ConfirmSimulatedGatewayDto dto, CancellationToken ct)
    {
        var payerId = User.GetUserId();
        var result = await _gatewayService.ConfirmSimulatedCheckoutAsync(payerId, dto, ct);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<PaymentVerificationResultDto>.Failure(result.Message ?? "Gateway verification declined."));
        }
        return Ok(ApiResponse<PaymentVerificationResultDto>.Success(result, result.Message ?? "Payment verified successfully."));
    }

    [HttpPost("webhook")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "Signed HMAC-SHA256 payment gateway callback webhook endpoint")]
    [ProducesResponseType(typeof(ApiResponse<PaymentVerificationResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Webhook(
        [FromBody] PaymentWebhookPayloadDto payload,
        [FromHeader(Name = "X-StaySpace-Signature")] string signature,
        CancellationToken ct)
    {
        var result = await _gatewayService.ProcessSignedWebhookAsync(payload, signature, ct);
        return Ok(ApiResponse<PaymentVerificationResultDto>.Success(result, result.Message ?? "Webhook processed."));
    }
}
