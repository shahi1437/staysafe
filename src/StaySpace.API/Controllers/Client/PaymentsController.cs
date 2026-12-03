using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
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
    [SwaggerOperation(Summary = "Initiate a verified digital payment checkout session (SSLCommerz Sandbox / Digital Wallet / Card)")]
    [ProducesResponseType(typeof(ApiResponse<PaymentSessionResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Initiate([FromBody] InitiatePaymentDto dto, CancellationToken ct)
    {
        var payerId = User.GetUserId();
        var callbackBaseUrl = $"{Request.Scheme}://{Request.Host}";
        var session = await _gatewayService.InitiatePaymentAsync(payerId, dto, callbackBaseUrl, ct);
        return Ok(ApiResponse<PaymentSessionResponseDto>.Success(session, "Checkout session initialized."));
    }

    [HttpPost("sslcommerz/callback")]
    [HttpGet("sslcommerz/callback")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "SSLCommerz Hosted Checkout browser callback (validates transaction and redirects to frontend result page)")]
    public async Task<IActionResult> SslCommerzCallback([FromQuery] string? outcome, CancellationToken ct)
    {
        var dto = await ReadSslCommerzCallbackAsync(outcome, ct);
        var result = await _gatewayService.HandleSslCommerzCallbackAsync(dto, ct);
        return Redirect(result.RedirectUrl);
    }

    [HttpPost("sslcommerz/ipn")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "SSLCommerz Instant Payment Notification (IPN) webhook endpoint")]
    [ProducesResponseType(typeof(ApiResponse<PaymentVerificationResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SslCommerzIpn(CancellationToken ct)
    {
        var dto = await ReadSslCommerzCallbackAsync(null, ct);
        var result = await _gatewayService.HandleSslCommerzCallbackAsync(dto, ct);
        return Ok(ApiResponse<PaymentVerificationResultDto>.Success(
            result.Verification,
            result.Verification.Message ?? "SSLCommerz IPN processed."));
    }

    private async Task<SslCommerzCallbackDto> ReadSslCommerzCallbackAsync(string? outcomeHint, CancellationToken ct)
    {
        IFormCollection? form = Request.HasFormContentType
            ? await Request.ReadFormAsync(ct)
            : null;

        string? Pick(string key)
        {
            if (form != null && form.TryGetValue(key, out var formVal) && !string.IsNullOrWhiteSpace(formVal.FirstOrDefault()))
                return formVal.FirstOrDefault();

            if (Request.Query.TryGetValue(key, out var queryVal) && !string.IsNullOrWhiteSpace(queryVal.FirstOrDefault()))
                return queryVal.FirstOrDefault();

            return null;
        }

        decimal? TryParseDecimal(string? raw) =>
            decimal.TryParse(raw, NumberStyles.Any, CultureInfo.InvariantCulture, out var parsed)
                ? parsed
                : null;

        return new SslCommerzCallbackDto
        {
            Status = Pick("status") ?? string.Empty,
            TranId = Pick("tran_id") ?? string.Empty,
            ValId = Pick("val_id"),
            Amount = TryParseDecimal(Pick("amount")),
            StoreAmount = TryParseDecimal(Pick("store_amount")),
            Currency = Pick("currency"),
            BankTranId = Pick("bank_tran_id"),
            CardType = Pick("card_type"),
            CardBrand = Pick("card_brand"),
            ValueA = Pick("value_a"),
            ValueB = Pick("value_b"),
            Error = Pick("error"),
            OutcomeHint = outcomeHint ?? Pick("outcome")
        };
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
