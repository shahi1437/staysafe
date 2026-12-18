using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Admin;

[ApiController]
[Authorize(Roles = "SuperAdmin")]
[Route("api/v1/admin/sign-ins")]
public class AdminSignInsController(SignInLog log) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null, [FromQuery] string? role = null, CancellationToken ct = default) =>
        Ok(await log.ListAsync(page, pageSize, search, role, ct));
}
