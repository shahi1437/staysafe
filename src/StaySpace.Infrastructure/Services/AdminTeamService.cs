using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Persistence.Seeders;

namespace StaySpace.Infrastructure.Services;

public record AdminTeamRow(Guid Id, string FullName, string Email, bool IsActive, DateTime AddedAt, DateTime? LastSignIn);

/// <summary>The main administrator adds and removes the other administrators.</summary>
public sealed class AdminTeamService(StaySpaceDbContext db)
{
    public const string MainOnly = "Only the main administrator can do this.";

    public async Task<ApplicationUser> MainAsync(Guid id, CancellationToken ct = default)
    {
        var me = await db.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == UserRole.SuperAdmin && u.IsActive && !u.IsDeleted, ct);
        if (me == null || await db.AdminMembers.AnyAsync(m => m.UserId == id, ct)) throw new ValidationException(MainOnly);
        return me;
    }

    public async Task<List<AdminTeamRow>> ListAsync(Guid mainId, CancellationToken ct = default)
    {
        await MainAsync(mainId, ct);
        return await db.AdminMembers.AsNoTracking()
            .Join(db.Users.AsNoTracking(), m => m.UserId, u => u.Id, (m, u) => new { m, u })
            .OrderByDescending(x => x.u.IsActive).ThenBy(x => x.m.CreatedAt)
            .Select(x => new AdminTeamRow(x.u.Id, x.u.FullName, x.u.Email, x.u.IsActive, x.m.CreatedAt, x.m.LastApprovedAt)).ToListAsync(ct);
    }

    /// <summary>Adds someone, or lets a removed one back in with a new password.</summary>
    public async Task AddAsync(Guid mainId, string? name, string? newEmail, string? password, CancellationToken ct = default)
    {
        var main = await MainAsync(mainId, ct);
        if (DatabaseSeeder.IsSampleEmail(main.Email))
            throw new ValidationException("First change your own email in Account Security. The sign-in codes are sent there.");
        var fullName = Text.Clip(name, 100);
        if (fullName.Length < 2) throw new ValidationException("Please enter the name.");
        var email = AdminLoginChange.CheckEmail(newEmail);
        AdminLoginChange.CheckPassword(password);

        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);
        var member = user == null ? null : await db.AdminMembers.FirstOrDefaultAsync(m => m.UserId == user.Id, ct);
        if (user != null && (member == null || user.IsActive || user.IsDeleted))
            throw new ValidationException("Another account already uses this email address.");

        if (user == null)
        {
            user = new ApplicationUser { Email = email, Role = UserRole.SuperAdmin, IsVerified = true, IsEmailVerified = true };
            db.Users.Add(user);
            db.AdminMembers.Add(new AdminMember { UserId = user.Id, AddedById = main.Id });
        }
        else member!.AddedById = main.Id;
        user.FullName = fullName;
        user.PasswordHash = AuthService.HashPassword(password!);
        user.TotpSecret = null;
        user.IsActive = true;
        user.TokenVersion++;
        Log(main, "ADMIN_ADDED", user);
        await db.SaveChangesAsync(ct);
    }

    public async Task RemoveAsync(Guid mainId, Guid userId, CancellationToken ct = default)
    {
        var main = await MainAsync(mainId, ct);
        if (!await db.AdminMembers.AnyAsync(m => m.UserId == userId, ct)) throw new NotFoundException("Administrator not found.");
        var user = await db.Users.FirstAsync(u => u.Id == userId, ct);
        user.IsActive = false;
        user.TokenVersion++;
        Log(main, "ADMIN_REMOVED", user);
        await db.SaveChangesAsync(ct);
    }

    private void Log(ApplicationUser main, string action, ApplicationUser target) =>
        db.AuditLogs.Add(new AuditLog { ActorId = main.Id, ActorEmail = main.Email, Action = action, TargetType = "User", TargetId = target.Id.ToString(), Details = target.Email });
}
