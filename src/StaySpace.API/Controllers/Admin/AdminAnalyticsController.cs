using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Features.Admin.DTOs;
using StaySpace.Application.Features.Admin.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/analytics")]
[Produces("application/json")]
public class AdminAnalyticsController : ControllerBase
{
    private readonly IAdminService _adminService;

    public AdminAnalyticsController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "Retrieve real-time platform KPIs, tenant occupancy rates, and revenue metrics")]
    [ProducesResponseType(typeof(PlatformAnalyticsDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAnalytics(CancellationToken ct)
    {
        var analytics = await _adminService.GetPlatformAnalyticsAsync(ct);
        return Ok(analytics);
    }
}

