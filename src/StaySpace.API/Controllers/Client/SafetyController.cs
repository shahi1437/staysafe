using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Safety.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/safety")]
[Produces("application/json")]
public class SafetyController : ControllerBase
{
    private readonly ISafetyService _safetyService;

    public SafetyController(ISafetyService safetyService)
    {
        _safetyService = safetyService;
    }

    // --- Feature A: Property Safety Profile ---

    [HttpGet("properties/{propertyId:guid}/profile")]
    [AllowAnonymous]
    [SwaggerOperation(Summary = "Get public safety profile and verification status for a property")]
    public async Task<IActionResult> GetPropertySafetyProfile([FromRoute] Guid propertyId, CancellationToken ct)
    {
        Guid? callerId = User.Identity?.IsAuthenticated == true ? User.GetUserId() : null;
        bool isAdmin = User.IsInRole("SuperAdmin");
        var profile = await _safetyService.GetPropertySafetyProfileAsync(propertyId, callerId, isAdmin, ct);
        return Ok(ApiResponse<PropertySafetyProfileDto?>.Success(profile));
    }

    [HttpPut("properties/{propertyId:guid}/profile")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Create or update a property's safety profile (owner only; material edits invalidate prior verification)")]
    public async Task<IActionResult> UpsertPropertySafetyProfile(
        [FromRoute] Guid propertyId,
        [FromBody] UpsertPropertySafetyProfileDto dto,
        CancellationToken ct)
    {
        var saved = await _safetyService.UpsertOwnerSafetyProfileAsync(propertyId, User.GetUserId(), dto, ct);
        return Ok(ApiResponse<PropertySafetyProfileDto>.Success(saved, "Property safety profile saved."));
    }

    // --- Feature C: Trusted Emergency Contacts ---

    [HttpGet("contacts")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "List authenticated user's trusted emergency contacts (max 3)")]
    public async Task<IActionResult> GetContacts(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var data = await _safetyService.GetMyEmergencyContactsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<EmergencyContactsResponseDto>.Success(data));
    }

    [HttpPost("contacts")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Add a trusted emergency contact (maximum 3 per user)")]
    public async Task<IActionResult> AddContact([FromBody] UpsertEmergencyContactDto dto, CancellationToken ct)
    {
        var created = await _safetyService.AddEmergencyContactAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<EmergencyContactDto>.Success(created, "Trusted emergency contact saved."));
    }

    [HttpPut("contacts/{contactId:guid}")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Update a trusted emergency contact")]
    public async Task<IActionResult> UpdateContact(
        [FromRoute] Guid contactId,
        [FromBody] UpsertEmergencyContactDto dto,
        CancellationToken ct)
    {
        var updated = await _safetyService.UpdateEmergencyContactAsync(User.GetUserId(), contactId, dto, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Emergency contact not found."));
        return Ok(ApiResponse<EmergencyContactDto>.Success(updated, "Trusted emergency contact updated."));
    }

    [HttpDelete("contacts/{contactId:guid}")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Delete a trusted emergency contact")]
    public async Task<IActionResult> DeleteContact([FromRoute] Guid contactId, CancellationToken ct)
    {
        var ok = await _safetyService.DeleteEmergencyContactAsync(User.GetUserId(), contactId, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Emergency contact not found."));
        return Ok(ApiResponse<bool>.Success(true, "Emergency contact deleted."));
    }

    // --- Feature D & E: Safety Check-In Timer & Shareable Link ---

    [HttpGet("check-ins")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "List authenticated user's safety check-ins and status history")]
    public async Task<IActionResult> GetMyCheckIns(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var list = await _safetyService.GetMyCheckInsAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<SafetyCheckInDto>>.Success(list));
    }

    [HttpPost("check-ins")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Start a timed safety check-in (30, 60, or 120 minutes) and generate a one-time share token")]
    public async Task<IActionResult> StartCheckIn([FromBody] StartSafetyCheckInDto dto, CancellationToken ct)
    {
        var created = await _safetyService.StartCheckInAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SafetyCheckInDto>.Success(created, "Safety check-in timer started."));
    }

    [HttpPost("check-ins/{checkInId:guid}/extend")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Extend an active safety check-in timer")]
    public async Task<IActionResult> ExtendCheckIn(
        [FromRoute] Guid checkInId,
        [FromBody] ExtendSafetyCheckInDto dto,
        CancellationToken ct)
    {
        var updated = await _safetyService.ExtendCheckInAsync(User.GetUserId(), checkInId, dto, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Safety check-in not found."));
        return Ok(ApiResponse<SafetyCheckInDto>.Success(updated, "Safety check-in timer extended."));
    }

    [HttpPost("check-ins/{checkInId:guid}/safe")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Mark a safety check-in as Safe")]
    public async Task<IActionResult> MarkSafe([FromRoute] Guid checkInId, CancellationToken ct)
    {
        var updated = await _safetyService.MarkSafeAsync(User.GetUserId(), checkInId, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Safety check-in not found."));
        return Ok(ApiResponse<SafetyCheckInDto>.Success(updated, "Marked safe! Check-in completed."));
    }

    [HttpPost("check-ins/{checkInId:guid}/cancel")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Cancel an active safety check-in timer and revoke its share link")]
    public async Task<IActionResult> CancelCheckIn([FromRoute] Guid checkInId, CancellationToken ct)
    {
        var updated = await _safetyService.CancelCheckInAsync(User.GetUserId(), checkInId, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Safety check-in not found."));
        return Ok(ApiResponse<SafetyCheckInDto>.Success(updated, "Safety check-in cancelled."));
    }

    [HttpPost("check-ins/{checkInId:guid}/revoke-share")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Revoke a shareable safety check-in link immediately")]
    public async Task<IActionResult> RevokeShare([FromRoute] Guid checkInId, CancellationToken ct)
    {
        var ok = await _safetyService.RevokeShareLinkAsync(User.GetUserId(), checkInId, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Safety check-in not found."));
        return Ok(ApiResponse<bool>.Success(true, "Share link revoked."));
    }

    [HttpPost("sos")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [EnableRateLimiting("SafetySos")]
    [SwaggerOperation(Summary = "Trigger one-tap SOS emergency alert (works with or without location consent)")]
    public async Task<IActionResult> TriggerSos([FromBody] TriggerSosDto dto, CancellationToken ct)
    {
        var incident = await _safetyService.TriggerSosAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<SafetyCheckInDto>.Success(incident, "SOS alert triggered and logged."));
    }

    [HttpGet("share/{token}")]
    [AllowAnonymous]
    [EnableRateLimiting("SafetyPublicShare")]
    [SwaggerOperation(Summary = "Public sanitized read-only view of an active/shared safety check-in link (no PII)")]
    public async Task<IActionResult> GetPublicShare([FromRoute] string token, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var view = await _safetyService.GetPublicShareCheckInAsync(token, ct);
        if (view == null)
            return NotFound(ApiResponse<object>.Failure("Safety share link is invalid, expired, or has been revoked."));

        return Ok(ApiResponse<PublicSafetyShareDto>.Success(view));
    }
}
