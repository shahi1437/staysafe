using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class HouseholdTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();

    [Fact]
    public async Task Mess_settlement_adds_up_and_strangers_stay_out()
    {
        var asha = _t.AddUser("Asha", UserRole.Tenant);
        var bina = _t.AddUser("Bina");
        var stranger = _t.AddUser("Stranger");
        var messes = new MessService(_t.Db);

        var id = await messes.CreateAsync(asha.Id, new() { Name = "Green Mess" });
        var code = (await _t.Db.Messes.SingleAsync()).JoinCode;
        await messes.JoinAsync(bina.Id, new() { Code = code.ToLowerInvariant() });
        var month = await messes.GetMonthAsync(asha.Id, id, "2026-12");
        var (a, b) = (month.Members.Single(m => m.Name == "Asha").Id, month.Members.Single(m => m.Name == "Bina").Id);

        await messes.SetMealAsync(asha.Id, id, new() { MemberId = a, Day = "2026-12-01", Meals = 6 });
        await messes.SetMealAsync(bina.Id, id, new() { MemberId = b, Day = "2026-12-01", Meals = 4 });
        await messes.AddEntryAsync(bina.Id, id, new() { MemberId = b, Day = "2026-12-01", Kind = "Bazar", Amount = 1000 });
        await messes.AddEntryAsync(asha.Id, id, new() { MemberId = a, Day = "2026-12-02", Kind = "Shared", Amount = 200 });
        // Another month must not count.
        await messes.AddEntryAsync(asha.Id, id, new() { MemberId = a, Day = "2026-11-02", Kind = "Bazar", Amount = 999 });

        month = await messes.GetMonthAsync(bina.Id, id, "2026-12");
        Assert.Equal(100m, month.MealRate);
        Assert.Equal(-500m, month.Members.Single(m => m.Id == a).Balance);
        Assert.Equal(500m, month.Members.Single(m => m.Id == b).Balance);
        Assert.Null(month.JoinCode);

        await Assert.ThrowsAsync<ValidationException>(() => messes.SetMealAsync(bina.Id, id, new() { MemberId = a, Day = "2026-12-01", Meals = 9 }));
        await Assert.ThrowsAsync<NotFoundException>(() => messes.GetMonthAsync(stranger.Id, id, "2026-12"));
    }

    [Fact]
    public async Task A_transaction_number_pays_nothing_until_the_owner_confirms_it()
    {
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var otherOwner = _t.AddUser("Other", UserRole.Owner);
        var tenant = _t.AddUser("Asha", UserRole.Tenant);
        var home = _t.AddListing(owner, 5000);
        var bill = new Invoice { TenantId = tenant.Id, PropertyId = home.Id, Month = 1, Year = 2027, RentAmount = 5000, TotalAmount = 5000 };
        _t.Db.Invoices.Add(bill);
        await _t.Db.SaveChangesAsync();
        var payments = new ManualPaymentService(_t.Db);

        await payments.SubmitAsync(tenant.Id, new() { InvoiceId = bill.Id, Channel = "bKash", TrxId = "9ABC123XYZ", Amount = 5000 });
        var claim = await _t.Db.ManualPayments.AsNoTracking().SingleAsync();
        Assert.Equal(0, await _t.Db.Payments.CountAsync());
        await Assert.ThrowsAsync<NotFoundException>(() => payments.ConfirmAsync(otherOwner.Id, claim.Id));

        await payments.ConfirmAsync(owner.Id, claim.Id);
        using var fresh = _t.NewContext();
        Assert.Equal(InvoiceStatus.Paid, (await fresh.Invoices.SingleAsync()).Status);
        Assert.Equal(1, await fresh.Payments.CountAsync());
        await Assert.ThrowsAsync<ValidationException>(() => new ManualPaymentService(fresh).ConfirmAsync(owner.Id, claim.Id));
    }

    [Fact]
    public async Task Owners_are_asked_before_a_quiet_listing_is_hidden()
    {
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var home = _t.AddListing(owner, 5000);
        var now = DateTime.UtcNow.AddDays(200);

        await new ListingTrustService(_t.Db).CheckFreshnessAsync(now);
        using (var fresh = _t.NewContext())
        {
            Assert.True((await fresh.Properties.SingleAsync()).IsActive);
        }

        using (var fresh = _t.NewContext())
        {
            await new ListingTrustService(fresh).ConfirmAvailableAsync(owner.Id, home.Id);
        }
        using (var fresh = _t.NewContext())
        {
            Assert.NotNull((await fresh.Properties.SingleAsync()).LastConfirmedAt);
        }
    }

    [Fact]
    public void Authenticator_codes_follow_the_standard()
    {
        // Published test value of RFC 6238 for the key "12345678901234567890" at 59 seconds.
        const string secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        Assert.True(TwoFactor.Verify(secret, "287082", DateTimeOffset.FromUnixTimeSeconds(59)));
        Assert.False(TwoFactor.Verify(secret, "287082", DateTimeOffset.FromUnixTimeSeconds(600)));
    }
}
