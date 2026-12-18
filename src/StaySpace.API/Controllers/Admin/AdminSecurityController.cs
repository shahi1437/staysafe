using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Admin;

public record TwoFactorRequest(string? Secret, string? Code);

public record LoginChangeRequest(string? CurrentPassword, string? Email, string? NewPassword, string? EmailCode, string? Code);

/// <summary>The administrator's own sign-in: address, password and second step.</summary>
[ApiController]
[Authorize(Roles = "SuperAdmin")]
[EnableRateLimiting("auth")]
[Route("api/v1/admin/security")]
public class AdminSecurityController : ControllerBase
{
    private readonly StaySpaceDbContext _context;
    private readonly IMemoryCache _cache;
    public AdminSecurityController(StaySpaceDbContext context, IMemoryCache cache) => (_context, _cache) = (context, cache);

    private Task<Domain.Entities.Identity.ApplicationUser> MeAsync(CancellationToken ct)
    {
        var id = User.GetUserId();
        return _context.Users.FirstAsync(u => u.Id == id, ct);
    }

    [HttpGet("two-factor")]
    public async Task<IActionResult> Status(CancellationToken ct) => Ok(new { enabled = (await MeAsync(ct)).TotpSecret != null });

    /// <summary>Only suggests a secret. It counts once the phone has proved with a code that it holds it.</summary>
    [HttpPost("two-factor/setup")]
    public async Task<IActionResult> Setup(CancellationToken ct)
    {
        var secret = TwoFactor.NewSecret();
        return Ok(new { secret, uri = TwoFactor.Uri(secret, (await MeAsync(ct)).Email) });
    }

    [HttpPost("two-factor/enable")]
    public async Task<IActionResult> Enable([FromBody] TwoFactorRequest req, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (me.TotpSecret != null) throw new ValidationException("Two-step sign-in is already on.");
        if (!TwoFactor.IsValidSecret(req.Secret) || !TwoFactor.Verify(req.Secret!, req.Code))
            throw new ValidationException("The code is not right. Check the time on your phone and try again.");
        me.TotpSecret = req.Secret;
        return await SaveAsync(me, "ADMIN_2FA_ENABLED", ct);
    }

    [HttpPost("two-factor/disable")]
    public async Task<IActionResult> Disable([FromBody] TwoFactorRequest req, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (me.TotpSecret != null && !TwoFactor.Verify(me.TotpSecret, req.Code))
            throw new ValidationException("The code is not right.");
        me.TotpSecret = null;
        return await SaveAsync(me, "ADMIN_2FA_DISABLED", ct);
    }

    [HttpGet("login")]
    public async Task<IActionResult> Login(CancellationToken ct) => Ok(new { email = (await MeAsync(ct)).Email });

    /// <summary>Sends a code to the new address, so that a typing mistake cannot lock anybody out.</summary>
    [HttpPost("login/code")]
    public async Task<IActionResult> SendLoginCode([FromBody] LoginChangeRequest req, [FromServices] AdminLoginChange change, CancellationToken ct)
    {
        await change.SendCodeAsync(await MeAsync(ct), req.CurrentPassword, req.Email, ct);
        return Ok(new { sent = true });
    }

    /// <summary>Changes the address and the password together. Every earlier sign-in ends.</summary>
    [HttpPut("login")]
    public async Task<IActionResult> ChangeLogin([FromBody] LoginChangeRequest req, [FromServices] AdminLoginChange change, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        await change.ApplyAsync(me, req.CurrentPassword, req.Email, req.NewPassword, req.EmailCode, req.Code, ct);
        // The sign-in check remembers accounts for half a minute, which would turn the new sign-in away.
        _cache.Remove($"account:{me.Id}");
        return Ok(new { email = me.Email });
    }

    private async Task<IActionResult> SaveAsync(Domain.Entities.Identity.ApplicationUser me, string action, CancellationToken ct)
    {
        _context.AuditLogs.Add(new AuditLog { ActorId = me.Id, ActorEmail = me.Email, Action = action, TargetType = "User", TargetId = me.Id.ToString(), Details = "Two-step sign-in changed." });
        await _context.SaveChangesAsync(ct);
        return Ok(new { enabled = me.TotpSecret != null });
    }
}
