using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class TestDatabase : IDisposable
{
    public const string Password = "Test-Password-1";
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public StaySpaceDbContext Db { get; }

    public TestDatabase()
    {
        _connection.Open();
        Db = NewContext();
        Db.Database.EnsureCreated();
    }

    public StaySpaceDbContext NewContext() =>
        new(new DbContextOptionsBuilder<StaySpaceDbContext>().UseSqlite(_connection).Options);

    public ApplicationUser AddUser(string name, UserRole role = UserRole.Seeker)
    {
        var user = new ApplicationUser
        {
            FullName = name,
            Email = $"{Guid.NewGuid():N}@example.com",
            Phone = "01712345678",
            Role = role,
            PasswordHash = AuthService.HashPassword(Password)
        };
        Db.Users.Add(user);
        Db.SaveChanges();
        return user;
    }

    public Property AddListing(ApplicationUser owner, decimal rent, string area = "Mirpur", string? photo = null,
        string description = "A bright and quiet home.", RentalTarget target = RentalTarget.WholeFlat)
    {
        var listing = new Property
        {
            OwnerId = owner.Id, Title = $"Home {Guid.NewGuid():N}"[..12], Description = description, Address = "Road 1",
            Area = area, City = "Dhaka", BaseRent = rent, RentalTarget = target, CoverImageUrl = photo,
            IsApproved = true, Latitude = 23.80, Longitude = 90.36
        };
        Db.Properties.Add(listing);
        Db.SaveChanges();
        return listing;
    }

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}
