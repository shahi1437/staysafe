using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;
using StaySpace.API.Extensions;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Admin;

public record AddAdminRequest(string? FullName, string? Email, string? Password);

/// <summary>The other administrators. Only the main administrator gets an answer here.</summary>
[ApiController]
[Authorize(Roles = "SuperAdmin")]
[EnableRateLimiting("auth")]
[Route("api/v1/admin/team")]
public class AdminTeamController(AdminTeamService team, IMemoryCache cache) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await team.ListAsync(User.GetUserId(), ct));

    [HttpPost]
    public async Task<IActionResult> Add([FromBody] AddAdminRequest req, CancellationToken ct)
    {
        await team.AddAsync(User.GetUserId(), req.FullName, req.Email, req.Password, ct);
        return Ok(await team.ListAsync(User.GetUserId(), ct));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Remove(Guid id, CancellationToken ct)
    {
        await team.RemoveAsync(User.GetUserId(), id, ct);
        // Ends an open session at once instead of after half a minute.
        cache.Remove($"account:{id}");
        return Ok(await team.ListAsync(User.GetUserId(), ct));
    }
}
