using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Trust.DTOs;
using StaySpace.Application.Features.Trust.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/agreements")]
[Produces("application/json")]
public class AdminAgreementsController : ControllerBase
{
    private readonly IDigitalAgreementService _agreementService;

    public AdminAgreementsController(IDigitalAgreementService agreementService)
    {
        _agreementService = agreementService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "List all digital rental agreements for SuperAdmin monitoring")]
    public async Task<IActionResult> GetAll([FromQuery] string? status = null, CancellationToken ct = default)
    {
        var list = await _agreementService.GetAllAgreementsForAdminAsync(status, ct);
        return Ok(ApiResponse<List<DigitalAgreementDto>>.Success(list));
    }

    [HttpPost("{agreementId:guid}/status")]
    [SwaggerOperation(Summary = "Update or revoke a digital rental agreement status with audit logging")]
    public async Task<IActionResult> UpdateStatus(
        [FromRoute] Guid agreementId,
        [FromBody] UpdateAgreementStatusDto dto,
        CancellationToken ct)
    {
        var updated = await _agreementService.AdminUpdateStatusAsync(
            agreementId,
            dto,
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Rental agreement not found."));
        return Ok(ApiResponse<DigitalAgreementDto>.Success(updated, $"Agreement status updated to {updated.Status}."));
    }
}
