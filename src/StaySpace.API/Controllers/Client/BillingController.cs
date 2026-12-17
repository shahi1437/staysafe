using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

public record SignAgreementRequest(string? UpdatedTerms, string? OtpCode = null, bool RequireOtp = false);

[ApiController]
[Authorize]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class BillingController : ControllerBase
{
    private readonly IBillingService _billingService;
    private readonly IAuthService _authService;

    public BillingController(IBillingService billingService, IAuthService authService)
    {
        _billingService = billingService;
        _authService = authService;
    }

    [HttpGet("tenant/{tenantId}/invoices")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Get all monthly invoices for the authenticated tenant")]
    [ProducesResponseType(typeof(ApiResponse<List<InvoiceDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTenantInvoices([FromRoute] Guid tenantId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(tenantId))
            return Forbid();

        var invoices = await _billingService.GetTenantInvoicesAsync(tenantId, ct);
        return Ok(ApiResponse<List<InvoiceDto>>.Success(invoices));
    }

    [HttpGet("owner/{ownerId}/invoices")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get all rent invoices across properties owned by the authenticated owner")]
    [ProducesResponseType(typeof(ApiResponse<List<InvoiceDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerInvoices([FromRoute] Guid ownerId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(ownerId))
            return Forbid();

        var invoices = await _billingService.GetOwnerInvoicesAsync(ownerId, ct);
        return Ok(ApiResponse<List<InvoiceDto>>.Success(invoices));
    }

    [HttpPost("cash-payment")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Verify and record an on-premise cash payment handover")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RecordCashPayment([FromBody] RecordCashPaymentDto dto, [FromQuery] Guid? ownerId = null, CancellationToken ct = default)
    {
        var currentOwnerId = User.GetUserId();
        var result = await _billingService.RecordCashPaymentAsync(currentOwnerId, dto, ct);
        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Invoice not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, "Cash payment verified and money receipt issued."));
    }

    [HttpPost("online-payment")]
    [SwaggerOperation(Summary = "Deprecated direct endpoint — disabled in favor of verified /client/payments gateway session")]
    public IActionResult ProcessOnlinePayment()
    {
        return BadRequest(ApiResponse<object>.Failure(
            "Direct unverified online payment is disabled. Initiate a signed gateway checkout session via POST /api/v1/client/payments/initiate."));
    }

    [HttpGet("tenant/{tenantId}/agreement")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Get the active digital rental tenancy agreement for the authenticated tenant")]
    [ProducesResponseType(typeof(ApiResponse<RentalAgreementDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAgreement([FromRoute] Guid tenantId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(tenantId))
            return Forbid();

        var agreement = await _billingService.GetActiveTenantAgreementAsync(tenantId, ct);
        if (agreement == null)
            return NotFound(ApiResponse<object>.Failure("No active tenancy agreement found."));

        return Ok(ApiResponse<RentalAgreementDto>.Success(agreement));
    }

    [HttpPost("agreements/{agreementId}/request-sign-otp")]
    [Authorize(Roles = "Owner,Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Send a 6-digit email OTP before signing a rental agreement")]
    [ProducesResponseType(typeof(ApiResponse<OtpDispatchResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RequestAgreementSignOtp([FromRoute] Guid agreementId, CancellationToken ct = default)
    {
        var dispatch = await _authService.IssuePurposeOtpAsync(User.GetUserId(), "AgreementSign", ct);
        return Ok(ApiResponse<OtpDispatchResponse>.Success(dispatch, dispatch.Message));
    }

    [HttpPost("agreements/{agreementId}/sign")]
    [Authorize(Roles = "Owner,Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Digitally sign a tenancy agreement with Email OTP verification, IP capture, and SHA-256 hash audit")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SignAgreement([FromRoute] Guid agreementId, [FromBody] SignAgreementRequest? req = null, CancellationToken ct = default)
    {
        var actorId = User.GetUserId();
        var isOwner = User.IsInRole("Owner");
        // Always required: a signature without the emailed code would prove nothing about who signed.
        await _authService.VerifyPurposeOtpAsync(actorId, "AgreementSign", req?.OtpCode ?? string.Empty, ct);

        var clientIp = Request.Headers["X-Forwarded-For"].FirstOrDefault()?.Split(',')[0].Trim()
                       ?? HttpContext.Connection.RemoteIpAddress?.ToString();

        var result = await _billingService.SignAgreementWithAuditAsync(
            agreementId,
            actorId,
            isOwner,
            req?.UpdatedTerms,
            clientIp,
            true,
            ct);

        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Agreement not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, "Tenancy agreement signed via Email OTP!"));
    }

    [HttpGet("agreements/verify/{code}")]
    [AllowAnonymous]
    [EnableRateLimiting("maps")]
    [SwaggerOperation(Summary = "Public QR certificate authenticity verification for a StaySpace rental agreement")]
    [ProducesResponseType(typeof(ApiResponse<AgreementVerificationResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> VerifyAgreement([FromRoute] string code, CancellationToken ct)
    {
        var res = await _billingService.VerifyAgreementByCodeAsync(code, ct);
        // Anyone can open this page, so it does not show from where the two people signed.
        res.OwnerSignedIp = null;
        res.TenantSignedIp = null;
        return Ok(ApiResponse<AgreementVerificationResultDto>.Success(res));
    }

    [HttpPost("run-monthly-cycle")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Run automated monthly rent invoice generation scoped to the authenticated owner")]
    [ProducesResponseType(typeof(ApiResponse<int>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RunMonthlyCycle([FromQuery] decimal utilityAmount = 0, CancellationToken ct = default)
    {
        Guid? ownerScope = User.IsInRole("SuperAdmin") ? null : User.GetUserId();
        var count = await _billingService.GenerateMonthlyInvoicesAsync(ownerScope, utilityAmount, ct);
        return Ok(ApiResponse<int>.Success(count, $"Generated {count} monthly rent invoices."));
    }

    [HttpGet("tenant/{tenantId}/rent-alert-status")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Check current month 1st-5th rent due window status and ensure alert generation")]
    [ProducesResponseType(typeof(ApiResponse<RentCycleAlertStatusDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRentAlertStatus([FromRoute] Guid tenantId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(tenantId))
            return Forbid();

        var status = await _billingService.GetTenantRentAlertStatusAsync(tenantId, null, ct);
        return Ok(ApiResponse<RentCycleAlertStatusDto>.Success(status));
    }

    [HttpPost("run-rent-alerts")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Send or simulate 1st-5th monthly rent due alerts to active unpaid tenants")]
    [ProducesResponseType(typeof(ApiResponse<RentReminderRunResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RunRentAlerts([FromQuery] bool simulateWindow = false, CancellationToken ct = default)
    {
        Guid? ownerScope = User.IsInRole("SuperAdmin") ? null : User.GetUserId();
        var result = await _billingService.EnsureMonthlyRentCycleAndAlertsAsync(null, ownerScope, simulateWindow, null, ct);
        return Ok(ApiResponse<RentReminderRunResultDto>.Success(
            result,
            $"Sent {result.NotificationsSent} rent reminder(s) and generated {result.InvoicesGenerated} invoice(s) for {result.CycleLabel}."));
    }
}
