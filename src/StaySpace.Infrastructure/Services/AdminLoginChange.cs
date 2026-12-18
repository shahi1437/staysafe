using System.Net.Mail;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public static class AdminLoginChange
{
    public const int MinPassword = 12;

    public static async Task ApplyAsync(StaySpaceDbContext db, ApplicationUser me, string? current, string? newEmail, string? newPassword, string? code, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(current) || !AuthService.VerifyPassword(current, me.PasswordHash))
            throw new ValidationException("The current password is not right.");
        if (me.TotpSecret != null && !TwoFactor.Verify(me.TotpSecret, code))
            throw new ValidationException("The code from your authenticator app is not right.");

        var email = newEmail?.Trim().ToLowerInvariant() ?? string.Empty;
        if (email.Length > 150 || !MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !parsed.Host.Contains('.'))
            throw new ValidationException("Please enter a valid email address.");
        if (newPassword is not { Length: >= MinPassword and <= 128 })
            throw new ValidationException($"The new password needs at least {MinPassword} characters.");
        if (newPassword == current)
            throw new ValidationException("The new password must differ from the current one.");
        if (await db.Users.AnyAsync(u => u.Id != me.Id && u.Email.ToLower() == email, ct))
            throw new ValidationException("Another account already uses this email address.");

        me.Email = email;
        me.PasswordHash = AuthService.HashPassword(newPassword);
        me.TokenVersion++;
        db.AuditLogs.Add(new AuditLog { ActorId = me.Id, ActorEmail = email, Action = "ADMIN_LOGIN_CHANGED", TargetType = "User", TargetId = me.Id.ToString(), Details = "Administrator email and password changed." });
        await db.SaveChangesAsync(ct);
    }
}
