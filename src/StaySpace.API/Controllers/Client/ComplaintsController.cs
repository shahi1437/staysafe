using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Complaints.DTOs;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Domain.Enums;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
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
    [SwaggerOperation(Summary = "Submit a maintenance issue or tenant complaint")]
    [ProducesResponseType(typeof(ApiResponse<Guid>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SubmitComplaint([FromQuery] Guid tenantId, [FromBody] CreateComplaintDto dto, CancellationToken ct)
    {
        var id = await _complaintService.SubmitComplaintAsync(tenantId, dto, ct);
        return Ok(ApiResponse<Guid>.Success(id, "Complaint registered successfully. Owner notified."));
    }

    [HttpGet("tenant/{tenantId}")]
    [SwaggerOperation(Summary = "Get all complaints lodged by a tenant")]
    [ProducesResponseType(typeof(ApiResponse<List<ComplaintDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTenantComplaints([FromRoute] Guid tenantId, CancellationToken ct)
    {
        var list = await _complaintService.GetTenantComplaintsAsync(tenantId, ct);
        return Ok(ApiResponse<List<ComplaintDto>>.Success(list));
    }

    [HttpGet("owner/{ownerId}")]
    [SwaggerOperation(Summary = "Get all complaints pending or resolved across owner's properties")]
    [ProducesResponseType(typeof(ApiResponse<List<ComplaintDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOwnerComplaints([FromRoute] Guid ownerId, CancellationToken ct)
    {
        var list = await _complaintService.GetOwnerComplaintsAsync(ownerId, ct);
        return Ok(ApiResponse<List<ComplaintDto>>.Success(list));
    }

    [HttpPatch("{id}/status")]
    [SwaggerOperation(Summary = "Update complaint progress status (Pending, InProgress, Resolved, Dismissed)")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateStatus(
        [FromRoute] Guid id,
        [FromQuery] Guid ownerId,
        [FromQuery] ComplaintStatus status,
        [FromQuery] string? notes,
        CancellationToken ct)
    {
        var result = await _complaintService.UpdateComplaintStatusAsync(id, ownerId, status, notes, ct);
        return Ok(ApiResponse<bool>.Success(result, $"Complaint marked as {status}."));
    }
}

