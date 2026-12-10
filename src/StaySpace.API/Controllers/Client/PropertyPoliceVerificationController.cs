using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Trust.DTOs;
using StaySpace.Application.Features.Trust.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Route("api/v1/client/police-verification")]
[Produces("application/json")]
public class PropertyPoliceVerificationController : ControllerBase
{
    private readonly IPropertyPoliceVerificationService _service;

    public PropertyPoliceVerificationController(IPropertyPoliceVerificationService service)
    {
        _service = service;
    }

    [HttpGet("properties/{propertyId:guid}/badge")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "Get sanitized public Police Verification badge for a property (no private documents or PII)")]
    public async Task<IActionResult> GetPublicBadge([FromRoute] Guid propertyId, CancellationToken ct)
    {
        var badge = await _service.GetPublicBadgeAsync(propertyId, ct);
        return Ok(ApiResponse<PublicPropertyPoliceBadgeDto>.Success(badge));
    }

    [HttpGet("properties/{propertyId:guid}")]
    [Authorize(Roles = "Owner,Police,SuperAdmin")]
    [SwaggerOperation(Summary = "Get property police verification request details (Owner, Police, or SuperAdmin only)")]
    public async Task<IActionResult> GetDetails([FromRoute] Guid propertyId, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var isStaff = User.IsInRole("SuperAdmin") || User.IsInRole("Police");
        var rec = await _service.GetVerificationForOwnerOrStaffAsync(propertyId, User.GetUserId(), isStaff, ct);
        return Ok(ApiResponse<PropertyPoliceVerificationDto?>.Success(rec));
    }

    [HttpPost("properties/{propertyId:guid}/submit")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Submit or resubmit a property for StaySpace Police Verification review")]
    public async Task<IActionResult> Submit(
        [FromRoute] Guid propertyId,
        [FromBody] SubmitPoliceVerificationDto dto,
        CancellationToken ct)
    {
        var saved = await _service.SubmitVerificationRequestAsync(propertyId, User.GetUserId(), dto, ct);
        return Ok(ApiResponse<PropertyPoliceVerificationDto>.Success(saved, "Property police verification request submitted."));
    }

    [HttpGet("queue")]
    [Authorize(Roles = "Police,SuperAdmin")]
    [SwaggerOperation(Summary = "List property police verification requests for authorized Police officers and SuperAdmins")]
    public async Task<IActionResult> GetQueue([FromQuery] string? status = null, CancellationToken ct = default)
    {
        Response.Headers.CacheControl = "no-store";
        var list = await _service.GetVerificationQueueAsync(status, ct);
        return Ok(ApiResponse<List<PropertyPoliceVerificationDto>>.Success(list));
    }

    [HttpPost("properties/{propertyId:guid}/review")]
    [Authorize(Roles = "Police,SuperAdmin")]
    [SwaggerOperation(Summary = "Approve, Reject, or Revoke a property police verification request (verified Police or SuperAdmin only)")]
    public async Task<IActionResult> Review(
        [FromRoute] Guid propertyId,
        [FromBody] ReviewPoliceVerificationDto dto,
        CancellationToken ct)
    {
        var role = User.IsInRole("SuperAdmin") ? "SuperAdmin" : "Police";
        var updated = await _service.ReviewVerificationAsync(
            propertyId,
            dto,
            User.GetUserId(),
            role,
            User.FindFirstValue(ClaimTypes.Email),
            ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Property police verification request not found."));
        return Ok(ApiResponse<PropertyPoliceVerificationDto>.Success(updated, $"Police verification marked as {updated.Status}."));
    }
}
