using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Entities.Subscriptions;

namespace StaySpace.Infrastructure.Persistence;

public class StaySpaceDbContext : DbContext
{
    public StaySpaceDbContext(DbContextOptions<StaySpaceDbContext> options) : base(options) { }

    public DbSet<ApplicationUser> Users => Set<ApplicationUser>();
    public DbSet<OwnerKycDocument> OwnerKycDocuments => Set<OwnerKycDocument>();
    public DbSet<Property> Properties => Set<Property>();
    public DbSet<Building> Buildings => Set<Building>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<Seat> Seats => Set<Seat>();
    public DbSet<Amenity> Amenities => Set<Amenity>();
    public DbSet<PropertyAmenity> PropertyAmenities => Set<PropertyAmenity>();
    public DbSet<PropertyImage> PropertyImages => Set<PropertyImage>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<RentalAgreement> RentalAgreements => Set<RentalAgreement>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Complaint> Complaints => Set<Complaint>();
    public DbSet<SubscriptionPlan> SubscriptionPlans => Set<SubscriptionPlan>();
    public DbSet<OwnerSubscription> OwnerSubscriptions => Set<OwnerSubscription>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        // Apply all decoupled IEntityTypeConfiguration files automatically from this assembly
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(StaySpaceDbContext).Assembly);
    }
}

