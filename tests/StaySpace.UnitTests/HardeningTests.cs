using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class HardeningTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();

    private static IConfiguration Config(string? allowDemo = null) => new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Key"] = "throwaway-test-key-throwaway-test-key-1234", ["Payments:AllowDemo"] = allowDemo
        }).Build();

    [Fact]
    public async Task Demo_payment_cannot_settle_a_bill_unless_it_is_switched_on()
    {
        var tenant = _t.AddUser("Asha", UserRole.Tenant);
        var home = _t.AddListing(_t.AddUser("Omar", UserRole.Owner), 5000);
        var bill = new Invoice { TenantId = tenant.Id, PropertyId = home.Id, Month = 1, Year = 2027, RentAmount = 5000, TotalAmount = 5000 };
        _t.Db.Invoices.Add(bill);
        await _t.Db.SaveChangesAsync();

        await Assert.ThrowsAsync<ValidationException>(() => new PaymentGatewayService(_t.Db, Config()).InitiatePaymentAsync(tenant.Id,
            new() { Purpose = "RentInvoice", ReferenceId = bill.Id, Method = PaymentMethod.DigitalPayment }));
        Assert.Empty(_t.Db.Payments);

        var session = await new PaymentGatewayService(_t.Db, Config("true")).InitiatePaymentAsync(tenant.Id,
            new() { Purpose = "RentInvoice", ReferenceId = bill.Id, Method = PaymentMethod.DigitalPayment });
        Assert.Equal(5000, session.Amount);
    }

    [Fact]
    public async Task A_new_owner_learns_nothing_about_a_stranger_from_a_phone_number()
    {
        var stranger = _t.AddUser("Asha", UserRole.Tenant);
        _t.Db.TenantProfiles.Add(new TenantProfile { UserId = stranger.Id, NidNumber = "1234567890", PermanentAddress = "Private", EmergencyContactPhone = "01999999999" });
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var home = _t.AddListing(owner, 5000);
        home.IsApproved = false;
        stranger.Phone = "01788888888";
        await _t.Db.SaveChangesAsync();

        var result = await new TenantComplianceService(_t.Db).OwnerManualCheckInAsync(owner.Id,
            new() { PropertyId = home.Id, TenantFullName = "Guess", TenantPhone = stranger.Phone, TenantNidNumber = "9999999999" });
        Assert.Null(result.TenantUserId);
        Assert.Null(result.PermanentAddress);
        Assert.Null(result.EmergencyContactPhone);
    }

    [Fact]
    public async Task Password_guessing_is_stopped_for_the_account()
    {
        var user = _t.AddUser("Asha");
        var auth = new AuthService(_t.Db, new TokenService(Config()));
        for (var i = 0; i < 10; i++)
            await Assert.ThrowsAsync<ValidationException>(() => auth.LoginAsync(new LoginRequest { Email = user.Email, Password = "wrong" }));
        await Assert.ThrowsAsync<ValidationException>(() => auth.LoginAsync(new LoginRequest { Email = user.Email, Password = TestDatabase.Password }));
    }

    [Fact]
    public async Task Unanswered_requests_give_the_home_back()
    {
        var home = _t.AddListing(_t.AddUser("Omar", UserRole.Owner), 5000);
        var bookings = new BookingService(_t.Db);
        var id = await bookings.CreateBookingRequestAsync(_t.AddUser("Asha").Id, new() { PropertyId = home.Id, MoveInDate = DateTime.UtcNow });
        Assert.Equal(0, await bookings.ExpireUnansweredRequestsAsync());

        (await _t.Db.Bookings.SingleAsync(b => b.Id == id)).CreatedAt = DateTime.UtcNow.AddDays(-4);
        await _t.Db.SaveChangesAsync();
        Assert.Equal(1, await bookings.ExpireUnansweredRequestsAsync());
        Assert.Equal(BookingStatus.Cancelled, (await _t.Db.Bookings.SingleAsync(b => b.Id == id)).Status);
    }

    [Fact]
    public async Task A_live_site_gets_no_sample_data_and_loses_known_passwords_once_it_has_its_own_admin()
    {
        await DatabaseSeeder.SeedAsync(_t.Db, sampleData: false);
        Assert.Empty(_t.Db.Users);
        Assert.Empty(_t.Db.Properties);

        var sample = _t.AddUser("Sample", UserRole.SuperAdmin);
        (sample.Email, sample.PasswordHash) = ("admin@stayspace.com", AuthService.HashPassword("Admin@12345"));
        await _t.Db.SaveChangesAsync();

        await DatabaseSeeder.SecureStaffAccountsAsync(_t.Db, null, null, false, NullLogger.Instance);
        Assert.True(sample.IsActive);
        await DatabaseSeeder.SecureStaffAccountsAsync(_t.Db, "me@example.com", "a-long-password-1", false, NullLogger.Instance);
        Assert.False(sample.IsActive);
        Assert.Equal(1, await _t.Db.Users.CountAsync(u => u.Role == UserRole.SuperAdmin && u.IsActive));
    }

    [Theory]
    [InlineData("Cox's Bazar", "Kolatoli", 21.4, 92.0)]
    [InlineData("Kushtia", "Mirpur", 23.9, 89.1)]
    [InlineData("Chapai Nawabganj", "Sadar", 24.6, 88.3)]
    [InlineData("Jashore", "Monihar", 23.2, 89.2)]
    [InlineData("Panchagarh", "Tetulia", 26.3, 88.6)]
    [InlineData("Dhaka", "Mirpur", 23.8, 90.4)]
    public void Every_district_has_its_own_place_on_the_map(string city, string area, double lat, double lng)
    {
        var found = PropertyService.ResolveCoordinates(city, area);
        Assert.Equal(lat, Math.Round(found.Lat, 1));
        Assert.Equal(lng, Math.Round(found.Lng, 1));
    }
}
