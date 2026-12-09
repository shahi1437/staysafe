using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Application.Features.Verification.Services;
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
    private readonly IDocumentAccessService _documentAccess;
    private readonly IWebHostEnvironment _env;

    public AdminKycController(
        IAdminService adminService,
        IDocumentAccessService documentAccess,
        IWebHostEnvironment env)
    {
        _adminService = adminService;
        _documentAccess = documentAccess;
        _env = env;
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

    [HttpGet("{kycId:guid}/document/{slot?}")]
    [Authorize(Roles = "SuperAdmin,Owner")]
    [SwaggerOperation(Summary = "Retrieve an authorized owner KYC document image (front, back, or license)")]
    public async Task<IActionResult> GetOwnerKycDocument([FromRoute] Guid kycId, [FromRoute] string? slot = "front", CancellationToken ct = default)
    {
        var decision = await _documentAccess.AuthorizeOwnerKycDocumentAsync(kycId, slot ?? "front", User.GetUserId(), User.GetUserRole(), ct);
        if (!decision.IsAllowed || string.IsNullOrWhiteSpace(decision.FileUrl))
            return Forbid();

        var physicalPath = UploadSecurityHelper.ResolvePrivateDocumentPath(
            _env.ContentRootPath,
            _env.WebRootPath,
            "kyc",
            decision.FileUrl);

        if (string.IsNullOrWhiteSpace(physicalPath))
            return NotFound(new { message = "Owner KYC document file not found." });

        Response.Headers.CacheControl = "private, no-store";
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return PhysicalFile(physicalPath, UploadSecurityHelper.GetImageContentType(physicalPath));
    }
}
