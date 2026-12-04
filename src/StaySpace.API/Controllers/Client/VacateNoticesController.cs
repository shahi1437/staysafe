using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Bookings.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/vacate-notices")]
[Produces("application/json")]
public class VacateNoticesController : ControllerBase
{
    private readonly IVacateNoticeService _vacateService;

    public VacateNoticesController(IVacateNoticeService vacateService)
    {
        _vacateService = vacateService;
    }

    [HttpGet("me")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Get active tenancy eligibility and tenant's submitted move-out leave notices")]
    public async Task<IActionResult> GetMyNotices(CancellationToken ct)
    {
        var status = await _vacateService.GetTenantVacateStatusAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<VacateEligibilityDto>.Success(status));
    }

    [HttpPost]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Submit a 1-month prior move-out leave form to notify Owner and Admin for re-listing")]
    public async Task<IActionResult> Submit([FromBody] CreateVacateNoticeDto dto, CancellationToken ct)
    {
        var created = await _vacateService.SubmitVacateNoticeAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<VacateNoticeDto>.Success(
            created,
            "Leave form submitted! Your landlord and StaySpace Admin have been notified."));
    }

    [HttpPost("{id}/withdraw")]
    [Authorize(Roles = "Tenant,Seeker,SuperAdmin")]
    [SwaggerOperation(Summary = "Withdraw a pending move-out notice before vacancy re-listing")]
    public async Task<IActionResult> Withdraw([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _vacateService.WithdrawVacateNoticeAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Leave notice not found."));
        return Ok(ApiResponse<bool>.Success(true, "Move-out leave notice withdrawn."));
    }

    [HttpGet("owner")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "List upcoming move-out leave notices across owner properties")]
    public async Task<IActionResult> GetOwnerNotices(CancellationToken ct)
    {
        var list = await _vacateService.GetOwnerVacateNoticesAsync(User.GetUserId(), ct);
        return Ok(ApiResponse<List<VacateNoticeDto>>.Success(list));
    }

    [HttpPost("{id}/acknowledge")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Acknowledge a tenant's move-out leave notice")]
    public async Task<IActionResult> Acknowledge([FromRoute] Guid id, [FromBody] AcknowledgeVacateNoticeDto? dto = null, CancellationToken ct = default)
    {
        var updated = await _vacateService.AcknowledgeByOwnerAsync(User.GetUserId(), id, dto ?? new AcknowledgeVacateNoticeDto(), ct);
        return Ok(ApiResponse<VacateNoticeDto>.Success(updated, "Leave notice acknowledged."));
    }

    [HttpPost("{id}/complete")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Mark move-out handover complete and release occupied seat")]
    public async Task<IActionResult> Complete([FromRoute] Guid id, CancellationToken ct)
    {
        var ok = await _vacateService.MarkCompletedAsync(User.GetUserId(), id, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Leave notice not found."));
        return Ok(ApiResponse<bool>.Success(true, "Move-out completed and unit marked available."));
    }
}
