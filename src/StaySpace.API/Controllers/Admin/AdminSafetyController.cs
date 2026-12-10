using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Safety.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/safety")]
[Produces("application/json")]
public class AdminSafetyController : ControllerBase
{
    private readonly ISafetyService _safetyService;

    public AdminSafetyController(ISafetyService safetyService)
    {
        _safetyService = safetyService;
    }

    [HttpGet("profiles")]
    [SwaggerOperation(Summary = "List property safety profiles for SuperAdmin verification")]
    public async Task<IActionResult> GetProfiles([FromQuery] string? status = null, CancellationToken ct = default)
    {
        var list = await _safetyService.GetAllSafetyProfilesForAdminAsync(status, ct);
        return Ok(ApiResponse<List<PropertySafetyProfileDto>>.Success(list));
    }

    [HttpPost("profiles/{propertyId:guid}/moderate")]
    [SwaggerOperation(Summary = "Approve (Verify), Reject, or Revoke a property safety profile")]
    public async Task<IActionResult> ModerateProfile(
        [FromRoute] Guid propertyId,
        [FromBody] ModerateSafetyProfileDto dto,
        CancellationToken ct)
    {
        var updated = await _safetyService.ModerateSafetyProfileAsync(
            propertyId,
            dto,
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            ct);

        if (updated == null)
            return NotFound(ApiResponse<object>.Failure("Property safety profile not found."));

        return Ok(ApiResponse<PropertySafetyProfileDto>.Success(updated, $"Safety profile marked as {updated.VerificationStatus}."));
    }

    [HttpGet("incidents")]
    [SwaggerOperation(Summary = "List SOS, Overdue, and Resolved safety check-in incidents")]
    public async Task<IActionResult> GetIncidents([FromQuery] string? status = null, CancellationToken ct = default)
    {
        var list = await _safetyService.GetAdminSafetyIncidentsAsync(status, ct);
        return Ok(ApiResponse<List<SafetyCheckInDto>>.Success(list));
    }

    [HttpPost("incidents/{checkInId:guid}/resolve")]
    [SwaggerOperation(Summary = "Resolve an active SOS or Overdue safety incident with audit note")]
    public async Task<IActionResult> ResolveIncident(
        [FromRoute] Guid checkInId,
        [FromBody] ResolveSafetyIncidentDto dto,
        CancellationToken ct)
    {
        var resolved = await _safetyService.ResolveIncidentAsync(
            checkInId,
            dto,
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            ct);

        if (resolved == null)
            return NotFound(ApiResponse<object>.Failure("Safety incident not found."));

        return Ok(ApiResponse<SafetyCheckInDto>.Success(resolved, "Safety incident resolved."));
    }

    [HttpGet("audit-logs")]
    [SwaggerOperation(Summary = "List immutable Women & Solo Safety audit trail entries")]
    public async Task<IActionResult> GetAuditLogs([FromQuery] int limit = 100, CancellationToken ct = default)
    {
        var logs = await _safetyService.GetSafetyAuditLogsAsync(limit, ct);
        return Ok(ApiResponse<List<SafetyAuditLogDto>>.Success(logs));
    }
}
