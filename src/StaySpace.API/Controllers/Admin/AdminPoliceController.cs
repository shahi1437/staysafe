using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

public record OfficerEmailRequest(string? Email);

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/police")]
[Produces("application/json")]
public class AdminPoliceController : ControllerBase
{
    private readonly IPolicePortalService _policeService;

    public AdminPoliceController(IPolicePortalService policeService)
    {
        _policeService = policeService;
    }

    [HttpGet("officers")]
    [SwaggerOperation(Summary = "List all Police Officers for Admin verification & oversight")]
    public async Task<IActionResult> GetOfficers(CancellationToken ct)
    {
        var list = await _policeService.GetAllPoliceOfficersAsync(ct);
        return Ok(list);
    }

    [HttpPost("officers")]
    [SwaggerOperation(Summary = "Provision a new Police Officer verification account (SuperAdmin only)")]
    public async Task<IActionResult> CreateOfficer([FromBody] CreatePoliceOfficerDto dto, CancellationToken ct)
    {
        var created = await _policeService.CreatePoliceOfficerAsync(
            dto,
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            ct);
        return Ok(created);
    }

    [HttpPut("officers/{profileId:guid}/email")]
    [SwaggerOperation(Summary = "Set the email that receives an officer's sign-in codes")]
    public async Task<IActionResult> ChangeEmail([FromRoute] Guid profileId, [FromBody] OfficerEmailRequest req, CancellationToken ct)
    {
        await _policeService.ChangeOfficerEmailAsync(profileId, req.Email, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        return Ok(new { success = true });
    }

    [HttpPost("officers/{profileId}/moderate")]
    [SwaggerOperation(Summary = "Verify or reject a Police Officer profile")]
    public async Task<IActionResult> ModerateOfficer([FromRoute] Guid profileId, [FromBody] ModerateVerificationDto dto, CancellationToken ct)
    {
        var ok = await _policeService.ModeratePoliceOfficerAsync(profileId, dto, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        if (!ok) return NotFound(new { message = "Police officer profile not found." });
        return Ok(new { success = true, message = $"Officer marked as {dto.Status}." });
    }

    [HttpGet("access-logs")]
    [SwaggerOperation(Summary = "Inspect immutable Police verification query logs across all officers")]
    public async Task<IActionResult> GetAccessLogs(CancellationToken ct)
    {
        var logs = await _policeService.GetAccessLogsAsync(null, ct);
        return Ok(logs);
    }

    [HttpGet("tenant-profiles")]
    [SwaggerOperation(Summary = "List tenant NID compliance profiles & uploaded documents for Admin moderation")]
    public async Task<IActionResult> GetTenantProfiles(CancellationToken ct)
    {
        var list = await _policeService.GetTenantProfilesForAdminAsync(ct);
        return Ok(list);
    }

    [HttpPost("tenant-profiles/{userId}/moderate")]
    [SwaggerOperation(Summary = "Verify or reject a tenant NID compliance profile & documents")]
    public async Task<IActionResult> ModerateTenantProfile([FromRoute] Guid userId, [FromBody] ModerateVerificationDto dto, CancellationToken ct)
    {
        var ok = await _policeService.ModerateTenantProfileAsync(userId, dto, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct);
        if (!ok) return NotFound(new { message = "Tenant profile not found." });
        return Ok(new { success = true, message = $"Tenant compliance marked as {dto.Status}." });
    }
}
