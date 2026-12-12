using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Safety.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

public record ResolveSosRequest(string? AdminNote);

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

    [HttpGet("alerts")]
    [SwaggerOperation(Summary = "List all Women & Solo Safety SOS and expired timer alerts")]
    public async Task<IActionResult> GetAlerts(CancellationToken ct)
    {
        var list = await _safetyService.GetAllAlertsForAdminAsync(ct);
        return Ok(list);
    }

    [HttpPost("alerts/{id}/resolve")]
    [SwaggerOperation(Summary = "Mark a safety SOS alert as verified & resolved")]
    public async Task<IActionResult> ResolveAlert([FromRoute] Guid id, [FromBody] ResolveSosRequest? req = null, CancellationToken ct = default)
    {
        var ok = await _safetyService.ResolveAlertAsync(User.GetUserId(), id, req?.AdminNote, ct);
        if (!ok) return NotFound(new { message = "Alert not found." });
        return Ok(new { success = true, message = "SOS alert resolved cleanly." });
    }
}
