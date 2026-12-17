using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Admin;

public record TwoFactorRequest(string? Secret, string? Code);

/// <summary>The administrator's own second step at sign-in.</summary>
[ApiController]
[Authorize(Roles = "SuperAdmin")]
[EnableRateLimiting("auth")]
[Route("api/v1/admin/security/two-factor")]
public class AdminSecurityController : ControllerBase
{
    private readonly StaySpaceDbContext _context;
    public AdminSecurityController(StaySpaceDbContext context) => _context = context;

    private Task<Domain.Entities.Identity.ApplicationUser> MeAsync(CancellationToken ct)
    {
        var id = User.GetUserId();
        return _context.Users.FirstAsync(u => u.Id == id, ct);
    }

    [HttpGet]
    public async Task<IActionResult> Status(CancellationToken ct) => Ok(new { enabled = (await MeAsync(ct)).TotpSecret != null });

    /// <summary>Only suggests a secret. It counts once the phone has proved with a code that it holds it.</summary>
    [HttpPost("setup")]
    public async Task<IActionResult> Setup(CancellationToken ct)
    {
        var secret = TwoFactor.NewSecret();
        return Ok(new { secret, uri = TwoFactor.Uri(secret, (await MeAsync(ct)).Email) });
    }

    [HttpPost("enable")]
    public async Task<IActionResult> Enable([FromBody] TwoFactorRequest req, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (me.TotpSecret != null) throw new ValidationException("Two-step sign-in is already on.");
        if (!TwoFactor.IsValidSecret(req.Secret) || !TwoFactor.Verify(req.Secret!, req.Code))
            throw new ValidationException("The code is not right. Check the time on your phone and try again.");
        me.TotpSecret = req.Secret;
        return await SaveAsync(me, "ADMIN_2FA_ENABLED", ct);
    }

    [HttpPost("disable")]
    public async Task<IActionResult> Disable([FromBody] TwoFactorRequest req, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (me.TotpSecret != null && !TwoFactor.Verify(me.TotpSecret, req.Code))
            throw new ValidationException("The code is not right.");
        me.TotpSecret = null;
        return await SaveAsync(me, "ADMIN_2FA_DISABLED", ct);
    }

    private async Task<IActionResult> SaveAsync(Domain.Entities.Identity.ApplicationUser me, string action, CancellationToken ct)
    {
        _context.AuditLogs.Add(new AuditLog { ActorId = me.Id, ActorEmail = me.Email, Action = action, TargetType = "User", TargetId = me.Id.ToString(), Details = "Two-step sign-in changed." });
        await _context.SaveChangesAsync(ct);
        return Ok(new { enabled = me.TotpSecret != null });
    }
}
