using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class AdminLoginChangeTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();

    private async Task<ApplicationUser> AdminAsync()
    {
        var admin = new ApplicationUser { FullName = "A", Email = "old-admin@site.com", Phone = "017", PasswordHash = AuthService.HashPassword("Old@12345678"), Role = UserRole.SuperAdmin };
        _t.Db.Users.AddRange(admin, new ApplicationUser { FullName = "B", Email = "taken@site.com", Phone = "018", PasswordHash = "x" });
        await _t.Db.SaveChangesAsync();
        return admin;
    }

    [Fact]
    public async Task The_new_sign_in_replaces_the_old_one()
    {
        var admin = await AdminAsync();
        await AdminLoginChange.ApplyAsync(_t.Db, admin, "Old@12345678", " Me@Site.com ", "a new long password", null);
        Assert.Equal(("me@site.com", 1), (admin.Email, admin.TokenVersion));
        Assert.True(AuthService.VerifyPassword("a new long password", admin.PasswordHash));
        Assert.False(AuthService.VerifyPassword("Old@12345678", admin.PasswordHash));
        Assert.Equal("ADMIN_LOGIN_CHANGED", (await _t.Db.AuditLogs.SingleAsync()).Action);
    }

    [Theory]
    [InlineData("wrong", "me@site.com", "a new long password")]
    [InlineData("Old@12345678", "not an address", "a new long password")]
    [InlineData("Old@12345678", "me@site", "a new long password")]
    [InlineData("Old@12345678", "TAKEN@site.com", "a new long password")]
    [InlineData("Old@12345678", "me@site.com", "short")]
    [InlineData("Old@12345678", "me@site.com", "Old@12345678")]
    public async Task Anything_wrong_changes_nothing(string current, string email, string password)
    {
        var admin = await AdminAsync();
        await Assert.ThrowsAsync<ValidationException>(() => AdminLoginChange.ApplyAsync(_t.Db, admin, current, email, password, null));
        Assert.Equal(("old-admin@site.com", 0), (admin.Email, admin.TokenVersion));
    }

    [Fact]
    public async Task With_two_steps_on_the_code_is_needed()
    {
        var admin = await AdminAsync();
        admin.TotpSecret = TwoFactor.NewSecret();
        await Assert.ThrowsAsync<ValidationException>(() => AdminLoginChange.ApplyAsync(_t.Db, admin, "Old@12345678", "me@site.com", "a new long password", null));
    }
}
