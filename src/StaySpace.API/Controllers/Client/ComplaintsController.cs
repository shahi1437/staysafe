using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Complaints.DTOs;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class ComplaintsController : ControllerBase
{
    private readonly IComplaintService _complaintService;

    public ComplaintsController(IComplaintService complaintService)
    {
        _complaintService = complaintService;
    }

    [HttpPost]
    [Authorize(Roles = "Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Submit a maintenance issue or tenant complaint (checked-in tenants only)")]
    [ProducesResponseType(typeof(ApiResponse<Guid>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SubmitComplaint([FromBody] CreateComplaintDto dto, [FromQuery] Guid? tenantId = null, CancellationToken ct = default)
    {
        var currentTenantId = User.GetUserId();
        var id = await _complaintService.SubmitComplaintAsync(currentTenantId, dto, ct);
        return Ok(ApiResponse<Guid>.Success(id, "Complaint registered successfully. Owner notified."));
    }

    [HttpGet("tenant/{tenantId}")]
    [Authorize(Roles = "Tenant,SuperAdmin")]
    [SwaggerOperation(Summary = "Get all complaints lodged by the authenticated tenant")]
    [ProducesResponseType(typeof(ApiResponse<List<ComplaintDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTenantComplaints([FromRoute] Guid tenantId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(tenantId))
            return Forbid();

        var list = await _complaintService.GetTenantComplaintsAsync(tenantId, ct);
        return Ok(ApiResponse<List<ComplaintDto>>.Success(list));
    }

    [HttpGet("owner/{ownerId}")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Get all complaints pending or resolved across owner's properties")]
    [ProducesResponseType(typeof(ApiResponse<List<ComplaintDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerComplaints([FromRoute] Guid ownerId, CancellationToken ct)
    {
        if (!User.CanAccessUserScope(ownerId))
            return Forbid();

        var list = await _complaintService.GetOwnerComplaintsAsync(ownerId, ct);
        return Ok(ApiResponse<List<ComplaintDto>>.Success(list));
    }

    [HttpPatch("{id}/status")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Update complaint progress status (Pending, InProgress, Resolved, Dismissed)")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateStatus(
        [FromRoute] Guid id,
        [FromQuery] ComplaintStatus status,
        [FromQuery] Guid? ownerId = null,
        [FromQuery] string? notes = null,
        CancellationToken ct = default)
    {
        var currentOwnerId = User.GetUserId();
        var result = await _complaintService.UpdateComplaintStatusAsync(id, currentOwnerId, status, notes, ct);
        if (!result)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Failure("Complaint not found or access denied."));

        return Ok(ApiResponse<bool>.Success(result, $"Complaint marked as {status}."));
    }
}
