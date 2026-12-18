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
        public bool Down { get; set; }
        public bool CanSend { get; set; } = true;
        public Task<(bool IsValid, string? Error)> ValidateEmailDeliverabilityAsync(string email, CancellationToken ct = default) => Task.FromResult((true, (string?)null));
        public Task<EmailSendResult> SendOtpEmailAsync(string toEmail, string recipientName, string purposeLabel, string otpCode, CancellationToken ct = default)
        {
            if (Down) return Task.FromResult(new EmailSendResult(false, "test"));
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

    private Task<AuthResponse> SignIn(string email, string password, string? ownerCode = null, string? emailCode = null, string? code = null) =>
        _auth.AdminLoginAsync(new LoginRequest { Email = email, Password = password, OwnerCode = ownerCode, EmailCode = emailCode, Code = code });

    private static async Task Refused(string message, Func<Task> act) =>
        Assert.Contains(message, (await Assert.ThrowsAsync<ValidationException>(act)).Message);

    [Fact]
    public async Task An_added_admin_needs_the_code_from_the_main_one()
    {
        var main = await MainAsync("main1@site.com");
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
        await Refused("EMAIL_CODE_REQUIRED", () => SignIn("me@site.com", Pass));
        Assert.NotEmpty((await SignIn("me@site.com", Pass, emailCode: _post.Sent[^1].Code)).Token);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task The_main_admin_needs_the_code_from_their_own_mailbox(bool hasApp)
    {
        var main = await MainAsync("main8@site.com");
        if (hasApp) main.TotpSecret = TwoFactor.NewSecret();
        await _t.Db.SaveChangesAsync();

        await Refused("Invalid administrator credentials", () => SignIn(main.Email, "wrong password"));
        Assert.Empty(_post.Sent);
        await Refused("EMAIL_CODE_REQUIRED", () => SignIn(main.Email, "Old@12345678"));
        await Refused("EMAIL_CODE_REQUIRED", () => SignIn(main.Email, "Old@12345678"));
        var mail = Assert.Single(_post.Sent);
        Assert.Equal(main.Email, mail.To);
        await Refused("Invalid verification code", () => SignIn(main.Email, "Old@12345678", emailCode: mail.Code == "111111" ? "222222" : "111111"));
        // A wrong app code is refused even when a good email code lies beside it, and never counts without the app.
        await Refused(hasApp ? "authenticator app" : "EMAIL_CODE_REQUIRED", () => SignIn(main.Email, "Old@12345678", code: "abcdef"));
        Assert.NotEmpty((await SignIn(main.Email, "Old@12345678", emailCode: mail.Code)).Token);
        await Refused("expired or not found", () => SignIn(main.Email, "Old@12345678", emailCode: mail.Code));
    }

    [Fact]
    public async Task Without_email_the_app_still_opens_the_door_and_an_added_admin_keeps_both_steps()
    {
        var main = await MainAsync("main9@site.com");
        await _team.AddAsync(main.Id, "Rahim", "rahim9@site.com", Pass);
        (await _t.Db.Users.SingleAsync(u => u.Email == "rahim9@site.com")).TotpSecret = TwoFactor.NewSecret();
        await _t.Db.SaveChangesAsync();
        await Refused("TWO_FACTOR_REQUIRED", () => SignIn("rahim9@site.com", Pass, emailCode: "123456"));
        Assert.Empty(_post.Sent);

        _post.CanSend = false;
        Assert.NotEmpty((await SignIn(main.Email, "Old@12345678")).Token);
        _post.CanSend = true;
        _post.Down = true;
        await Refused("could not be sent", () => SignIn(main.Email, "Old@12345678"));
        main.TotpSecret = TwoFactor.NewSecret();
        await _t.Db.SaveChangesAsync();
        await Refused("TWO_FACTOR_REQUIRED", () => SignIn(main.Email, "Old@12345678"));
    }

    [Fact]
    public async Task An_officer_needs_the_code_from_their_own_mailbox()
    {
        var main = await MainAsync("main7@site.com");
        var police = new PolicePortalService(_t.Db);
        var made = await police.CreatePoliceOfficerAsync(new() { FullName = "SI Rafiq", Email = "rafiq7@site.com", Phone = "01700000000", Password = Pass, BadgeNumber = "BP1", ThanaName = "Savar" }, main.Id, main.Email);
        Task<AuthResponse> In(string email, string password, string? code = null) => _auth.PoliceLoginAsync(new LoginRequest { Email = email, Password = password, EmailCode = code });

        await Refused("Invalid Police", () => In("rafiq7@site.com", "wrong password"));
        Assert.Empty(_post.Sent);
        await Refused("EMAIL_CODE_REQUIRED", () => In("rafiq7@site.com", Pass));
        await Refused("EMAIL_CODE_REQUIRED", () => In("rafiq7@site.com", Pass));
        var mail = Assert.Single(_post.Sent);
        Assert.Equal("rafiq7@site.com", mail.To);
        await Refused("Invalid verification code", () => In("rafiq7@site.com", Pass, mail.Code == "111111" ? "222222" : "111111"));
        Assert.Equal(UserRole.Police, (await In("rafiq7@site.com", Pass, mail.Code)).User.Role);
        await Refused("expired or not found", () => In("rafiq7@site.com", Pass, mail.Code));

        await Refused("already exists", () => police.ChangeOfficerEmailAsync(made.Id, "taken@site.com", main.Id, null));
        await police.ChangeOfficerEmailAsync(made.Id, "New7@Site.com", main.Id, null);
        await Refused("Invalid Police", () => In("rafiq7@site.com", Pass));
        await Refused("EMAIL_CODE_REQUIRED", () => In("new7@site.com", Pass));
        Assert.Equal("new7@site.com", _post.Sent[^1].To);
    }

    [Fact]
    public async Task No_code_is_mailed_to_the_sample_officers()
    {
        _t.Db.Users.Add(new ApplicationUser { FullName = "S", Email = "inspector.rafiq@dmp.gov.bd", PasswordHash = AuthService.HashPassword(Pass), Role = UserRole.Police });
        await _t.Db.SaveChangesAsync();
        await Refused("no working email", () => _auth.PoliceLoginAsync(new LoginRequest { Email = "inspector.rafiq@dmp.gov.bd", Password = Pass }));
        Assert.Empty(_post.Sent);
    }

    [Fact]
    public async Task Confirming_an_email_is_no_way_into_a_staff_account()
    {
        var main = await MainAsync("main6@site.com");
        await _auth.SendCodeAsync(main.Id, main.Email, "x", "EmailVerification", "x");
        await Assert.ThrowsAsync<NotFoundException>(() => _auth.VerifyEmailOtpAsync(new VerifyEmailOtpRequest { Email = main.Email, OtpCode = _post.Sent[0].Code }));
    }
}
