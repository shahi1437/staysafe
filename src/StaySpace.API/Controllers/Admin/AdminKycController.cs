using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Admin.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

public record KycActionRequest(Guid OwnerId, string? Reason);

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/owner-kyc")]
[Produces("application/json")]
public class AdminKycController : ControllerBase
{
    private readonly IAdminService _adminService;

    public AdminKycController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "List property owners pending or completed KYC verification")]
    [ProducesResponseType(typeof(List<OwnerKycSummaryDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPendingKyc(CancellationToken ct)
    {
        var list = await _adminService.GetPendingKycOwnersAsync(ct);
        return Ok(list);
    }

    [HttpPost("verify")]
    [SwaggerOperation(Summary = "Approve an owner's NID and business identity")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> VerifyOwner([FromBody] KycActionRequest req, CancellationToken ct)
    {
        var actorId = User.GetUserId();
        var actorEmail = User.FindFirstValue(ClaimTypes.Email);
        var success = await _adminService.VerifyOwnerKycAsync(req.OwnerId, true, null, actorId, actorEmail, ct);
        if (!success) return NotFound(new { message = "Owner KYC record not found." });
        return Ok(new { success = true, message = "Owner identity verified successfully." });
    }

    [HttpPost("reject")]
    [SwaggerOperation(Summary = "Reject an owner's KYC submission with explanation")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RejectOwner([FromBody] KycActionRequest req, CancellationToken ct)
    {
        var actorId = User.GetUserId();
        var actorEmail = User.FindFirstValue(ClaimTypes.Email);
        var success = await _adminService.VerifyOwnerKycAsync(req.OwnerId, false, req.Reason, actorId, actorEmail, ct);
        if (!success) return NotFound(new { message = "Owner KYC record not found." });
        return Ok(new { success = true, message = "Owner KYC rejected." });
    }
}
