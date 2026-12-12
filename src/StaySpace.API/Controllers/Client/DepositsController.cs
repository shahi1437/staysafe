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
[Route("api/v1/client/deposits")]
[Produces("application/json")]
public class DepositsController : ControllerBase
{
    private const long MaxProofBytes = 3 * 1024 * 1024;

    private readonly IDepositService _depositService;
    private readonly IWebHostEnvironment _env;

    public DepositsController(IDepositService depositService, IWebHostEnvironment env)
    {
        _depositService = depositService;
        _env = env;
    }

    [HttpPost("upload-proof")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [RequestSizeLimit(MaxProofBytes + 1024 * 64)]
    [SwaggerOperation(Summary = "Upload photo evidence for deposit deduction or dispute (max 3 MB)")]
    public async Task<IActionResult> UploadProof(IFormFile file, CancellationToken ct)
    {
        var saved = await UploadSecurityHelper.SaveValidatedImageAsync(
            file,
            _env.WebRootPath,
            _env.ContentRootPath,
            "deposits",
            MaxProofBytes,
            ct);

        return Ok(ApiResponse<object>.Success(new
        {
            url = saved.Url,
            fileName = saved.FileName,
            sizeBytes = saved.SizeBytes
        }, "Proof image uploaded."));
    }

    [HttpGet("tenant")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "List security deposit tracker records for authenticated tenant")]
    public async Task<IActionResult> GetMyDeposits(CancellationToken ct)
    {
        var list = await _depositService.GetTenantDepositsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<SecurityDepositDto>>.Success(list));
    }

    [HttpGet("owner")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "List security deposit tracker records across owner properties")]
    public async Task<IActionResult> GetOwnerDeposits(CancellationToken ct)
    {
        var list = await _depositService.GetOwnerDepositsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<SecurityDepositDto>>.Success(list));
    }

    [HttpPost]
    [Authorize(Roles = "Owner,Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Initialize a security deposit tracker entry for an active stay")]
    public async Task<IActionResult> CreateRecord([FromBody] CreateDepositRecordDto dto, CancellationToken ct)
    {
        var created = await _depositService.EnsureOrCreateDepositAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SecurityDepositDto>.Success(created, "Security deposit tracker initialized."));
    }

    [HttpPost("{id}/propose-settlement")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Propose security deposit refund or itemized deduction with photo proof")]
    public async Task<IActionResult> ProposeSettlement([FromRoute] Guid id, [FromBody] ProposeDepositDeductionDto dto, CancellationToken ct)
    {
        var updated = await _depositService.ProposeDeductionOrRefundAsync(User.GetUserId(), id, dto, ct);
        return Ok(ApiResponse<SecurityDepositDto>.Success(updated, "Deposit settlement sent to tenant for confirmation."));
    }

    [HttpPost("{id}/confirm")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Tenant confirms deposit settlement & completes refund ledger")]
    public async Task<IActionResult> ConfirmSettlement([FromRoute] Guid id, CancellationToken ct)
    {
        var updated = await _depositService.TenantRespondAsync(User.GetUserId(), id, true, null, ct);
        return Ok(ApiResponse<SecurityDepositDto>.Success(updated, "Deposit settlement confirmed & refunded!"));
    }

    [HttpPost("{id}/dispute")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Tenant opens a deposit dispute for SuperAdmin mediation")]
    public async Task<IActionResult> OpenDispute([FromRoute] Guid id, [FromBody] OpenDepositDisputeDto dto, CancellationToken ct)
    {
        var updated = await _depositService.TenantRespondAsync(User.GetUserId(), id, false, dto, ct);
        return Ok(ApiResponse<SecurityDepositDto>.Success(updated, "Deposit dispute submitted to StaySpace Admin for mediation."));
    }
}
