using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class AdminTeamTests : IDisposable
{
    private const string Pass = "a new long password";
    private readonly TestDatabase _t = new();
    private readonly Post _post = new();
    private readonly AuthService _auth;
    private readonly AdminTeamService _team;
    public void Dispose() => _t.Dispose();

    public AdminTeamTests()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Key"] = "throwaway-test-key-throwaway-test-key-1234" }).Build();
        _auth = new AuthService(_t.Db, new TokenService(config), _post, config);
        _team = new AdminTeamService(_t.Db);
    }

    private sealed class Post : IEmailDeliveryService
    {
        public List<(string To, string Label, string Code)> Sent { get; } = new();
        public Task<(bool IsValid, string? Error)> ValidateEmailDeliverabilityAsync(string email, CancellationToken ct = default) => Task.FromResult((true, (string?)null));
        public Task<EmailSendResult> SendOtpEmailAsync(string toEmail, string recipientName, string purposeLabel, string otpCode, CancellationToken ct = default)
        {
            Sent.Add((toEmail, purposeLabel, otpCode));
            return Task.FromResult(new EmailSendResult(true, "test"));
        }
        public Task<bool> SendNotificationEmailAsync(string toEmail, string recipientName, string subject, string htmlBody, CancellationToken ct = default) => Task.FromResult(true);
    }

    private async Task<ApplicationUser> MainAsync(string email)
    {
        var main = new ApplicationUser { FullName = "Main", Email = email, PasswordHash = AuthService.HashPassword("Old@12345678"), Role = UserRole.SuperAdmin };
        _t.Db.Users.AddRange(main, new ApplicationUser { FullName = "B", Email = "taken@site.com", PasswordHash = "x" });
        await _t.Db.SaveChangesAsync();
        return main;
    }

    private Task<AuthResponse> SignIn(string email, string password, string? ownerCode = null) =>
        _auth.AdminLoginAsync(new LoginRequest { Email = email, Password = password, OwnerCode = ownerCode });

    private static async Task Refused(string message, Func<Task> act) =>
        Assert.Contains(message, (await Assert.ThrowsAsync<ValidationException>(act)).Message);

    [Fact]
    public async Task The_main_admin_signs_in_alone_and_an_added_one_needs_the_code_from_the_main_one()
    {
        var main = await MainAsync("main1@site.com");
        Assert.NotEmpty((await SignIn(main.Email, "Old@12345678")).Token);
        Assert.Empty(_post.Sent);
        await _team.AddAsync(main.Id, "Rahim", "Rahim1@Site.com", Pass);

        await Refused("OWNER_CODE_REQUIRED", () => SignIn("rahim1@site.com", Pass));
        await Refused("OWNER_CODE_REQUIRED", () => SignIn("rahim1@site.com", Pass));
        var mail = Assert.Single(_post.Sent);
        Assert.Equal("main1@site.com", mail.To);
        Assert.Contains("rahim1@site.com", mail.Label);

        await Refused("Invalid verification code", () => SignIn("rahim1@site.com", Pass, mail.Code == "111111" ? "222222" : "111111"));
        await Refused("Invalid administrator credentials", () => SignIn("rahim1@site.com", "wrong password", mail.Code));
        var session = await SignIn("rahim1@site.com", Pass, mail.Code);
        Assert.Equal(UserRole.SuperAdmin, session.User.Role);
        // Every sign-in needs its own code.
        await Refused("expired or not found", () => SignIn("rahim1@site.com", Pass, mail.Code));
        Assert.NotNull(Assert.Single(await _team.ListAsync(main.Id)).LastSignIn);
    }

    [Fact]
    public async Task An_added_admin_cannot_add_or_remove_and_a_removed_one_is_out_at_once()
    {
        var main = await MainAsync("main2@site.com");
        await _team.AddAsync(main.Id, "Rahim", "rahim2@site.com", Pass);
        var helper = await _t.Db.Users.SingleAsync(u => u.Email == "rahim2@site.com");
        await Refused(AdminTeamService.MainOnly, () => _team.ListAsync(helper.Id));
        await Refused(AdminTeamService.MainOnly, () => _team.AddAsync(helper.Id, "Friend", "friend@site.com", Pass));
        await Assert.ThrowsAsync<NotFoundException>(() => _team.RemoveAsync(main.Id, main.Id));

        var version = helper.TokenVersion;
        await _team.RemoveAsync(main.Id, helper.Id);
        Assert.True(helper.TokenVersion > version);
        await Refused("deactivated", () => SignIn(helper.Email, Pass));
        Assert.Empty(_post.Sent);

        await _team.AddAsync(main.Id, "Rahim", helper.Email, "another long password");
        await Refused("OWNER_CODE_REQUIRED", () => SignIn(helper.Email, "another long password"));
        Assert.Single(await _team.ListAsync(main.Id));
    }

    [Theory]
    [InlineData("", "new@site.com", Pass)]
    [InlineData("Rahim", "taken@site.com", Pass)]
    [InlineData("Rahim", "not an address", Pass)]
    [InlineData("Rahim", "new@site.com", "short")]
    public async Task A_bad_entry_adds_nobody(string name, string email, string password)
    {
        var main = await MainAsync("main3@site.com");
        await Assert.ThrowsAsync<ValidationException>(() => _team.AddAsync(main.Id, name, email, password));
        Assert.Empty(_t.Db.AdminMembers);
    }

    [Fact]
    public async Task Codes_must_not_go_to_the_sample_address_and_an_added_admin_does_not_replace_the_main_one()
    {
        var main = await MainAsync("admin@stayspace.com");
        main.PasswordHash = AuthService.HashPassword("Admin@12345");
        await _t.Db.SaveChangesAsync();
        await Refused("First change your own email", () => _team.AddAsync(main.Id, "Rahim", "rahim4@site.com", Pass));

        var helper = new ApplicationUser { FullName = "H", Email = "h4@site.com", PasswordHash = "x", Role = UserRole.SuperAdmin };
        _t.Db.Users.Add(helper);
        _t.Db.AdminMembers.Add(new AdminMember { UserId = helper.Id, AddedById = main.Id });
        await _t.Db.SaveChangesAsync();
        await DatabaseSeeder.SecureStaffAccountsAsync(_t.Db, null, null, false, NullLogger.Instance);
        Assert.True(main.IsActive);
    }

    [Fact]
    public async Task The_new_address_proves_itself_before_anything_changes()
    {
        var main = await MainAsync("main5@site.com");
        var change = new AdminLoginChange(_t.Db, _auth);
        await Refused("current password", () => change.SendCodeAsync(main, "wrong", "me@site.com"));
        await Refused("already uses", () => change.SendCodeAsync(main, "Old@12345678", "TAKEN@site.com"));
        await Refused("valid email", () => change.SendCodeAsync(main, "Old@12345678", "me@site"));
        await change.SendCodeAsync(main, "Old@12345678", " Me@Site.com ");
        var mail = Assert.Single(_post.Sent);
        Assert.Equal("me@site.com", mail.To);

        await Refused("at least 12", () => change.ApplyAsync(main, "Old@12345678", "me@site.com", "short", mail.Code, null));
        await Refused("must differ", () => change.ApplyAsync(main, "Old@12345678", "me@site.com", "Old@12345678", mail.Code, null));
        await Refused("expired or not found", () => change.ApplyAsync(main, "Old@12345678", "other@site.com", Pass, mail.Code, null));
        Assert.Equal(("main5@site.com", 0), (main.Email, main.TokenVersion));

        await change.ApplyAsync(main, "Old@12345678", "me@site.com", Pass, mail.Code, null);
        Assert.Equal(("me@site.com", 1), (main.Email, main.TokenVersion));
        Assert.NotEmpty((await SignIn("me@site.com", Pass)).Token);
    }

    [Fact]
    public async Task Confirming_an_email_is_no_way_into_a_staff_account()
    {
        var main = await MainAsync("main6@site.com");
        await _auth.SendCodeAsync(main.Id, main.Email, "x", "EmailVerification", "x");
        await Assert.ThrowsAsync<NotFoundException>(() => _auth.VerifyEmailOtpAsync(new VerifyEmailOtpRequest { Email = main.Email, OtpCode = _post.Sent[0].Code }));
    }
}
