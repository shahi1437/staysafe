using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class OwnerVerificationTests : IDisposable
{
    private readonly TestDatabase _t = new();
    private OwnerVerificationService Service => new(_t.Db);

    public void Dispose() => _t.Dispose();

    private static SubmitOwnerNidDto Nid(string number = "1234567890", string photo = "a") =>
        new() { NidNumber = number, NidFrontUrl = $"/uploads/kyc/{photo}1.jpg", NidBackUrl = $"/uploads/kyc/{photo}2.jpg" };

    private ApplicationUser AddOwner(string name)
    {
        var owner = _t.AddUser(name, UserRole.Owner);
        _t.Db.OwnerKycDocuments.Add(new OwnerKycDocument { UserId = owner.Id, BusinessName = name, NidNumber = OwnerVerificationService.NoNid });
        _t.Db.SaveChanges();
        return owner;
    }

    [Fact]
    public async Task An_owner_is_approved_only_after_sending_a_nid_and_hears_the_result()
    {
        var owner = AddOwner("Karim");
        var admin = new AdminService(_t.Db);
        Assert.Equal("NotSubmitted", (await Service.GetMineAsync(owner.Id)).Status);
        await Assert.ThrowsAsync<ValidationException>(() => admin.VerifyOwnerKycAsync(owner.Id, true));

        Assert.Equal("Pending", (await Service.SubmitNidAsync(owner.Id, Nid())).Status);
        await admin.VerifyOwnerKycAsync(owner.Id, false, "Photo is blurred");
        var rejected = await Service.GetMineAsync(owner.Id);
        Assert.Equal(("Rejected", "Photo is blurred"), (rejected.Status, rejected.RejectionReason));

        await Service.SubmitNidAsync(owner.Id, Nid(photo: "b"));
        await admin.VerifyOwnerKycAsync(owner.Id, true);
        Assert.Equal("Verified", (await Service.GetMineAsync(owner.Id)).Status);
        Assert.True(_t.Db.Users.Single(u => u.Id == owner.Id).IsVerified);
        Assert.Equal(2, _t.Db.Notifications.Count(n => n.UserId == owner.Id && n.TargetUrl == "/portal/owner/verification"));

        // Changed papers need a new check.
        Assert.Equal("Pending", (await Service.SubmitNidAsync(owner.Id, Nid("১২৩৪-৫৬৭৮-৯০১২৩", "c"))).Status);
        Assert.Equal("1234567890123", (await Service.GetMineAsync(owner.Id)).NidNumber);
        Assert.False(_t.Db.Users.Single(u => u.Id == owner.Id).IsVerified);
    }

    [Theory]
    [InlineData("12345")]
    [InlineData("12345678901")]
    [InlineData("12345abcde")]
    [InlineData("x1234567890")]
    [InlineData("")]
    public async Task A_wrong_nid_number_is_refused(string number)
    {
        var owner = AddOwner("Karim");
        await Assert.ThrowsAsync<ValidationException>(() => Service.SubmitNidAsync(owner.Id, Nid(number)));
    }

    [Fact]
    public async Task Tenants_demo_accounts_and_copied_photos_are_refused()
    {
        var (first, second, demo, tenant) = (AddOwner("First"), AddOwner("Second"), AddOwner("Demo"), _t.AddUser("Tenant", UserRole.Tenant));
        demo.Email = "demo.owner" + DemoAccountService.EmailDomain;
        _t.Db.SaveChanges();

        await Service.SubmitNidAsync(first.Id, Nid());
        await Assert.ThrowsAsync<ValidationException>(() => Service.SubmitNidAsync(second.Id, Nid()));
        await Assert.ThrowsAsync<ValidationException>(() => Service.SubmitNidAsync(demo.Id, Nid(photo: "d")));
        await Assert.ThrowsAsync<ValidationException>(() => Service.SubmitNidAsync(tenant.Id, Nid(photo: "t")));
        await Assert.ThrowsAsync<ValidationException>(() => Service.SubmitNidAsync(second.Id, new() { NidNumber = "1234567890", NidFrontUrl = "/uploads/kyc/s1.jpg" }));
    }
}
