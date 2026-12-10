using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Entities.Marketplace;
using StaySpace.Domain.Entities.Police;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Entities.Roadmap;
using StaySpace.Domain.Entities.Safety;
using StaySpace.Domain.Entities.Subscriptions;
using StaySpace.Domain.Entities.Trust;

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
    public DbSet<VacateNotice> VacateNotices => Set<VacateNotice>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<PaymentSession> PaymentSessions => Set<PaymentSession>();
    public DbSet<Complaint> Complaints => Set<Complaint>();
    public DbSet<SubscriptionPlan> SubscriptionPlans => Set<SubscriptionPlan>();
    public DbSet<OwnerSubscription> OwnerSubscriptions => Set<OwnerSubscription>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Advertisement> Advertisements => Set<Advertisement>();
    public DbSet<AdvertisementBoost> AdvertisementBoosts => Set<AdvertisementBoost>();
    public DbSet<AdvertisementPayment> AdvertisementPayments => Set<AdvertisementPayment>();
    public DbSet<Refund> Refunds => Set<Refund>();
    public DbSet<TenantProfile> TenantProfiles => Set<TenantProfile>();
    public DbSet<TenantDocument> TenantDocuments => Set<TenantDocument>();
    public DbSet<TenantOccupancyHistory> TenantOccupancyHistories => Set<TenantOccupancyHistory>();
    public DbSet<PoliceOfficerProfile> PoliceOfficerProfiles => Set<PoliceOfficerProfile>();
    public DbSet<PoliceAccessRequest> PoliceAccessRequests => Set<PoliceAccessRequest>();
    public DbSet<PoliceAccessLog> PoliceAccessLogs => Set<PoliceAccessLog>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<PropertyReview> PropertyReviews => Set<PropertyReview>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<NotificationPreference> NotificationPreferences => Set<NotificationPreference>();
    public DbSet<SavedSearch> SavedSearches => Set<SavedSearch>();
    public DbSet<PropertySafetyProfile> PropertySafetyProfiles => Set<PropertySafetyProfile>();
    public DbSet<EmergencyContact> EmergencyContacts => Set<EmergencyContact>();
    public DbSet<SafetyCheckIn> SafetyCheckIns => Set<SafetyCheckIn>();
    public DbSet<AgreementVersion> AgreementVersions => Set<AgreementVersion>();
    public DbSet<AgreementOtpChallenge> AgreementOtpChallenges => Set<AgreementOtpChallenge>();
    public DbSet<PropertyPoliceVerification> PropertyPoliceVerifications => Set<PropertyPoliceVerification>();
    public DbSet<ChatConversation> ChatConversations => Set<ChatConversation>();
    public DbSet<ChatMessage> ChatMessages => Set<ChatMessage>();
    public DbSet<DepositLedger> DepositLedgers => Set<DepositLedger>();
    public DbSet<DepositLedgerEntry> DepositLedgerEntries => Set<DepositLedgerEntry>();
    public DbSet<DepositDispute> DepositDisputes => Set<DepositDispute>();
    public DbSet<WebPushSubscription> WebPushSubscriptions => Set<WebPushSubscription>();
    public DbSet<RoommateProfile> RoommateProfiles => Set<RoommateProfile>();
    public DbSet<PropertyQuestion> PropertyQuestions => Set<PropertyQuestion>();
    public DbSet<PropertyVisitSchedule> PropertyVisitSchedules => Set<PropertyVisitSchedule>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        // Apply all decoupled IEntityTypeConfiguration files automatically from this assembly
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(StaySpaceDbContext).Assembly);
    }
}

