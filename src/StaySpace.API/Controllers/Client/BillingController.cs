using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class BillingController : ControllerBase
{
    private readonly IBillingService _billingService;

    public BillingController(IBillingService billingService)
    {
        _billingService = billingService;
    }

    [HttpGet("tenant/{tenantId}/invoices")]
    [SwaggerOperation(Summary = "Get all monthly invoices for a tenant")]
    [ProducesResponseType(typeof(ApiResponse<List<InvoiceDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTenantInvoices([FromRoute] Guid tenantId, CancellationToken ct)
    {
        var invoices = await _billingService.GetTenantInvoicesAsync(tenantId, ct);
        return Ok(ApiResponse<List<InvoiceDto>>.Success(invoices));
    }

    [HttpGet("owner/{ownerId}/invoices")]
    [SwaggerOperation(Summary = "Get all rent invoices across properties owned by owner")]
    [ProducesResponseType(typeof(ApiResponse<List<InvoiceDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerInvoices([FromRoute] Guid ownerId, CancellationToken ct)
    {
        var invoices = await _billingService.GetOwnerInvoicesAsync(ownerId, ct);
        return Ok(ApiResponse<List<InvoiceDto>>.Success(invoices));
    }

    [HttpPost("cash-payment")]
    [SwaggerOperation(Summary = "Verify and record an on-premise cash payment handover")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RecordCashPayment([FromQuery] Guid ownerId, [FromBody] RecordCashPaymentDto dto, CancellationToken ct)
    {
        var result = await _billingService.RecordCashPaymentAsync(ownerId, dto, ct);
        return Ok(ApiResponse<bool>.Success(result, "Cash payment verified and money receipt issued."));
    }

    [HttpPost("online-payment")]
    [SwaggerOperation(Summary = "Process payment via online gateway (bKash / SSLCommerz / Stripe)")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ProcessOnlinePayment([FromQuery] Guid tenantId, [FromQuery] Guid invoiceId, [FromQuery] PaymentMethod method, CancellationToken ct)
    {
        var result = await _billingService.ProcessOnlinePaymentAsync(tenantId, invoiceId, method, ct);
        return Ok(ApiResponse<bool>.Success(result, "Online payment completed and receipt generated."));
    }

    [HttpGet("tenant/{tenantId}/agreement")]
    [SwaggerOperation(Summary = "Get the active digital rental tenancy agreement for a tenant")]
    [ProducesResponseType(typeof(ApiResponse<RentalAgreementDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAgreement([FromRoute] Guid tenantId, CancellationToken ct)
    {
        var agreement = await _billingService.GetActiveTenantAgreementAsync(tenantId, ct);
        if (agreement == null)
            return NotFound(ApiResponse<object>.Failure("No active tenancy agreement found."));

        return Ok(ApiResponse<RentalAgreementDto>.Success(agreement));
    }

    [HttpPost("run-monthly-cycle")]
    [SwaggerOperation(Summary = "Run automated recurring monthly rent invoice generation")]
    [ProducesResponseType(typeof(ApiResponse<int>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RunMonthlyCycle(CancellationToken ct)
    {
        var count = await _billingService.GenerateMonthlyInvoicesAsync(ct);
        return Ok(ApiResponse<int>.Success(count, $"Generated {count} monthly rent invoices."));
    }
}

