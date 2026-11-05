using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Admin.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Route("api/v1/admin/subscription-plans")]
[Produces("application/json")]
public class AdminSubscriptionsController : ControllerBase
{
    private readonly IAdminService _adminService;

    public AdminSubscriptionsController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "Get all SaaS owner subscription tiers and commission tiers")]
    [ProducesResponseType(typeof(List<SubscriptionPlanDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPlans(CancellationToken ct)
    {
        var plans = await _adminService.GetSubscriptionPlansAsync(ct);
        return Ok(plans);
    }

    [HttpPut("{id}")]
    [SwaggerOperation(Summary = "Update subscription pricing, room/property quotas, and commission")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdatePlan([FromRoute] Guid id, [FromBody] SubscriptionPlanDto dto, CancellationToken ct)
    {
        var success = await _adminService.UpdateSubscriptionPlanAsync(id, dto, ct);
        if (!success) return NotFound(new { message = "Subscription plan not found." });
        return Ok(new { success = true, message = "Subscription plan updated successfully." });
    }
}

