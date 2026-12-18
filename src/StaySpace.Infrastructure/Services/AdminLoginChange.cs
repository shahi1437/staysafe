using System.Net.Mail;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>An administrator's new email and password. The new address has to prove itself with a code first.</summary>
public sealed class AdminLoginChange(StaySpaceDbContext db, IAuthService auth)
{
    public const int MinPassword = 12;
    private const string Purpose = "AdminEmailChange";

    public static string CheckEmail(string? value)
    {
        var email = value?.Trim().ToLowerInvariant() ?? string.Empty;
        if (email.Length > 150 || !MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !parsed.Host.Contains('.'))
            throw new ValidationException("Please enter a valid email address.");
        return email;
    }

    public static void CheckPassword(string? value)
    {
        if (value is not { Length: >= MinPassword and <= 128 })
            throw new ValidationException($"The new password needs at least {MinPassword} characters.");
    }

    private async Task<string> CheckAsync(ApplicationUser me, string? current, string? newEmail, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(current) || !AuthService.VerifyPassword(current, me.PasswordHash))
            throw new ValidationException("The current password is not right.");
        var email = CheckEmail(newEmail);
        if (await db.Users.AnyAsync(u => u.Id != me.Id && u.Email.ToLower() == email, ct))
            throw new ValidationException("Another account already uses this email address.");
        return email;
    }

    public async Task SendCodeAsync(ApplicationUser me, string? current, string? newEmail, CancellationToken ct = default) =>
        await auth.SendCodeAsync(me.Id, await CheckAsync(me, current, newEmail, ct), me.FullName, Purpose, "Admin email change", ct);

    public async Task ApplyAsync(ApplicationUser me, string? current, string? newEmail, string? newPassword, string? emailCode, string? appCode, CancellationToken ct = default)
    {
        var email = await CheckAsync(me, current, newEmail, ct);
        CheckPassword(newPassword);
        if (newPassword == current)
            throw new ValidationException("The new password must differ from the current one.");
        if (me.TotpSecret != null && !TwoFactor.Verify(me.TotpSecret, appCode))
            throw new ValidationException("The code from your authenticator app is not right.");
        await auth.UseCodeAsync(email, Purpose, emailCode ?? string.Empty, ct);

        me.Email = email;
        me.PasswordHash = AuthService.HashPassword(newPassword!);
        me.IsEmailVerified = true;
        me.TokenVersion++;
        db.AuditLogs.Add(new AuditLog { ActorId = me.Id, ActorEmail = email, Action = "ADMIN_LOGIN_CHANGED", TargetType = "User", TargetId = me.Id.ToString(), Details = "Administrator email and password changed." });
        await db.SaveChangesAsync(ct);
    }
}
