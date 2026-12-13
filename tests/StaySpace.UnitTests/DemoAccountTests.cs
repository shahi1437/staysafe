using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class DemoAccountTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();

    private DemoAccountService Service(string? enabled = null)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Key"] = "throwaway-test-key-throwaway-test-key-1234", ["Auth:DemoLogin"] = enabled
        }).Build();
        return new DemoAccountService(_t.Db, new TokenService(config), config, NullLogger<DemoAccountService>.Instance);
    }

    [Fact]
    public async Task Opens_the_same_three_accounts_and_one_hidden_home()
    {
        foreach (var role in new[] { UserRole.Owner, UserRole.Tenant, UserRole.Seeker, UserRole.Owner, UserRole.Tenant })
        {
            var result = await Service().SignInAsync(role);
            Assert.Equal(role, result.User.Role);
            Assert.NotEmpty(result.Token);
        }
        Assert.Equal(3, await _t.Db.Users.CountAsync());
        Assert.False((await _t.Db.Properties.AsNoTracking().SingleAsync()).IsApproved);
        Assert.Equal(BookingStatus.CheckedIn, (await _t.Db.Bookings.SingleAsync()).Status);
        Assert.Equal(6000, (await _t.Db.Invoices.SingleAsync()).TotalAmount);
    }

    [Fact]
    public async Task The_demo_tenant_moves_back_in_after_a_move_out()
    {
        await Service().SignInAsync(UserRole.Tenant);
        var history = await _t.Db.TenantOccupancyHistories.SingleAsync();
        var owner = await _t.Db.Users.SingleAsync(u => u.Role == UserRole.Owner);
        await new TenantComplianceService(_t.Db).OwnerCheckOutTenantAsync(owner.Id, history.Id, new());
        await Service().SignInAsync(UserRole.Owner);
        Assert.Equal(1, await _t.Db.Bookings.CountAsync(b => b.Status == BookingStatus.CheckedIn));
        Assert.Equal(1, await _t.Db.Properties.CountAsync());
    }

    [Theory]
    [InlineData(UserRole.SuperAdmin, null)]
    [InlineData(UserRole.Police, null)]
    [InlineData(UserRole.Seeker, "false")]
    public async Task Never_opens_staff_accounts_and_can_be_switched_off(UserRole role, string? enabled)
    {
        await Assert.ThrowsAsync<ValidationException>(() => Service(enabled).SignInAsync(role));
        Assert.Empty(_t.Db.Users);
    }
}
