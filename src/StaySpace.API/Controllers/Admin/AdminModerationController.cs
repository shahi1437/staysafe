using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Infrastructure.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

public record ModerationActionRequest(Guid PropertyId);
public record BulkModerationRequest(List<Guid> PropertyIds, bool Approve);
public record PoliceBadgeActionRequest(Guid PropertyId, bool IsPoliceVerified, int ValidityMonths = 12);

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/property-moderation")]
[Produces("application/json")]
public class AdminModerationController : ControllerBase
{
    private readonly IAdminService _adminService;

    public AdminModerationController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "List properties awaiting platform compliance moderation")]
    [ProducesResponseType(typeof(List<PropertyModerationDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPendingModeration(CancellationToken ct)
    {
        var list = await _adminService.GetPendingModerationPropertiesAsync(ct);
        return Ok(list);
    }

    [HttpPost("approve")]
    [SwaggerOperation(Summary = "Approve property listing to become searchable and publicly bookable")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ApproveProperty([FromBody] ModerationActionRequest req, CancellationToken ct)
    {
        var actorId = User.GetUserId();
        var actorEmail = User.FindFirstValue(ClaimTypes.Email);
        var success = await _adminService.ModeratePropertyAsync(req.PropertyId, true, actorId, actorEmail, ct);
        if (!success) return NotFound(new { message = "Property not found." });
        return Ok(new { success = true, message = "Property listing approved and published." });
    }

    [HttpPost("flag")]
    [SwaggerOperation(Summary = "Flag or unpublish property listing for policy violation")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> FlagProperty([FromBody] ModerationActionRequest req, CancellationToken ct)
    {
        var actorId = User.GetUserId();
        var actorEmail = User.FindFirstValue(ClaimTypes.Email);
        var success = await _adminService.ModeratePropertyAsync(req.PropertyId, false, actorId, actorEmail, ct);
        if (!success) return NotFound(new { message = "Property not found." });
        return Ok(new { success = true, message = "Property flagged and hidden from public search." });
    }

    [HttpPost("bulk")]
    [SwaggerOperation(Summary = "Approve or unpublish several listings at once")]
    public async Task<IActionResult> ModerateMany([FromBody] BulkModerationRequest req, CancellationToken ct)
    {
        var ids = (req.PropertyIds ?? new()).Distinct().Take(100).ToList();
        var changed = 0;
        foreach (var id in ids)
            if (await _adminService.ModeratePropertyAsync(id, req.Approve, User.GetUserId(), User.FindFirstValue(ClaimTypes.Email), ct))
                changed++;
        return Ok(new { success = true, changed });
    }

    [HttpGet("scam-flags")]
    [SwaggerOperation(Summary = "Listings worth a closer look: reused photos, unusually low rent, advance-payment wording")]
    public async Task<IActionResult> GetScamFlags([FromServices] IScamDetectionService scam, [FromServices] IWebHostEnvironment env, CancellationToken ct) =>
        Ok(await scam.ScanAsync(string.IsNullOrWhiteSpace(env.WebRootPath) ? Path.Combine(env.ContentRootPath, "wwwroot") : env.WebRootPath, ct));

    [HttpGet("reports")]
    [SwaggerOperation(Summary = "Listings that visitors reported")]
    public async Task<IActionResult> GetReports([FromServices] ListingTrustService trust, CancellationToken ct) =>
        Ok(await trust.GetOpenReportsAsync(ct));

    [HttpPost("reports/{propertyId:guid}/close")]
    [SwaggerOperation(Summary = "Mark all reports about a listing as handled")]
    public async Task<IActionResult> CloseReports(Guid propertyId, [FromServices] ListingTrustService trust, CancellationToken ct) =>
        Ok(new { success = true, closed = await trust.CloseReportsAsync(propertyId, ct) });

    [HttpPost("police-badge")]
    [SwaggerOperation(Summary = "Grant or revoke non-PII Police Verified badge with verification date & expiry")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> SetPoliceBadge([FromBody] PoliceBadgeActionRequest req, CancellationToken ct)
    {
        var actorId = User.GetUserId();
        var actorEmail = User.FindFirstValue(ClaimTypes.Email);
        var success = await _adminService.SetPoliceVerifiedBadgeAsync(req.PropertyId, req.IsPoliceVerified, req.ValidityMonths, actorId, actorEmail, ct);
        if (!success) return NotFound(new { message = "Property not found." });
        return Ok(new
        {
            success = true,
            message = req.IsPoliceVerified
                ? "Police Verified badge granted (public non-PII trust indicator)."
                : "Police Verified badge revoked."
        });
    }
}
