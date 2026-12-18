using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.API.Controllers.Admin;

public record MapKeyRequest(string? Key);

/// <summary>The key of the map service. It can be written and checked here, never read.</summary>
[ApiController]
[Authorize(Roles = "SuperAdmin")]
[EnableRateLimiting("auth")]
[Route("api/v1/admin/map-key")]
public class AdminMapController : ControllerBase
{
    private readonly ICommuteService _service;
    private readonly StaySpaceDbContext _context;
    public AdminMapController(ICommuteService service, StaySpaceDbContext context) => (_service, _context) = (service, context);

    [HttpGet]
    public async Task<IActionResult> Status(CancellationToken ct) => Ok(new { status = await _service.MapKeyStatusAsync(ct) });

    [HttpPut]
    public async Task<IActionResult> Save([FromBody] MapKeyRequest req, [FromServices] StaySpace.Infrastructure.Services.AdminTeamService team, CancellationToken ct)
    {
        await team.MainAsync(User.GetUserId(), ct);
        var status = await _service.SaveMapKeyAsync(req.Key, ct);
        if (status != "invalid")
        {
            var id = User.GetUserId();
            var email = _context.Users.Where(u => u.Id == id).Select(u => u.Email).FirstOrDefault() ?? id.ToString();
            _context.AuditLogs.Add(new AuditLog { ActorId = id, ActorEmail = email, Action = "MAP_KEY_CHANGED", TargetType = "Setting", TargetId = "map-key", Details = status == "none" ? "Map key removed." : "Map key saved." });
            await _context.SaveChangesAsync(ct);
        }
        return Ok(new { status });
    }
}
