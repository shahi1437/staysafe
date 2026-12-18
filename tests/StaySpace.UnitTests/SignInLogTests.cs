using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class SignInLogTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();
    private const string Phone = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36";

    [Fact]
    public async Task Shows_who_came_in_and_who_was_refused()
    {
        var log = new SignInLog(_t.Db);
        var owner = new UserDto { Id = Guid.NewGuid(), FullName = "Karim", Email = "karim@site.com", Role = UserRole.Owner };
        await log.AddAsync(owner, null, Phone, "103.10.20.30");
        await log.AddAsync(owner, null, Phone, "103.10.20.30");
        await log.AddAsync(null, "guess@site.com", null, "not an address");

        var all = await log.ListAsync(1, 20, null, null);
        Assert.Equal((3, 1, 1), (all.TotalCount, all.PeopleToday, all.FailedToday));
        var row = Assert.Single((await log.ListAsync(1, 1, "KARIM", "Owner")).Items);
        Assert.Equal(("Android, Chrome", "103.10.20.x", true), (row.Device, row.Network, row.Success));
        Assert.Equal("guess@site.com", Assert.Single((await log.ListAsync(1, 20, null, "Failed")).Items).Email);
        Assert.Empty((await log.ListAsync(1, 20, null, "Tenant")).Items);
    }

    [Theory]
    [InlineData("Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36 Edg/130.0", "Windows, Edge")]
    [InlineData("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1", "iPhone/iPad, Safari")]
    [InlineData("", "Unknown")]
    public void Names_the_device(string agent, string expected) => Assert.Equal(expected, SignInLog.Device(agent));

    [Theory]
    [InlineData("2400:c600:1234:5678::1", "2400:c600:1234::x")]
    [InlineData("::ffff:103.10.20.30", "103.10.20.x")]
    [InlineData(null, "")]
    public void Hides_the_last_part_of_the_address(string? address, string expected) => Assert.Equal(expected, SignInLog.Network(address));
}
