using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Billing.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/deposits")]
[Produces("application/json")]
public class AdminDepositsController : ControllerBase
{
    private readonly IDepositService _depositService;

    public AdminDepositsController(IDepositService depositService)
    {
        _depositService = depositService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "List all security deposits and active disputes for Admin mediation")]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var list = await _depositService.GetAllForAdminAsync(ct);
        return Ok(list);
    }

    [HttpPost("{id}/resolve")]
    [SwaggerOperation(Summary = "Mediate a disputed security deposit and issue binding refund decision")]
    public async Task<IActionResult> Resolve([FromRoute] Guid id, [FromBody] ResolveDepositDisputeDto dto, CancellationToken ct)
    {
        var updated = await _depositService.ResolveDisputeByAdminAsync(
            User.GetUserId(),
            User.FindFirstValue(ClaimTypes.Email),
            id,
            dto,
            ct);
        return Ok(new { success = true, message = "Deposit dispute resolved & parties notified.", deposit = updated });
    }
}
