using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Entities.Marketplace;
using StaySpace.Domain.Entities.Messaging;
using StaySpace.Domain.Entities.Police;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Entities.Safety;
using StaySpace.Domain.Entities.Subscriptions;

namespace StaySpace.Infrastructure.Persistence;

public class StaySpaceDbContext : DbContext
{
    public StaySpaceDbContext(DbContextOptions<StaySpaceDbContext> options) : base(options) { }

    public DbSet<ApplicationUser> Users => Set<ApplicationUser>();
    public DbSet<SignInRecord> SignInRecords => Set<SignInRecord>();
    public DbSet<AdminMember> AdminMembers => Set<AdminMember>();
    public DbSet<EmailOtpRecord> EmailOtpRecords => Set<EmailOtpRecord>();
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
    public DbSet<SafetyProfile> SafetyProfiles => Set<SafetyProfile>();
    public DbSet<SafetyCheckIn> SafetyCheckIns => Set<SafetyCheckIn>();
    public DbSet<SosAlert> SosAlerts => Set<SosAlert>();
    public DbSet<ChatConversation> ChatConversations => Set<ChatConversation>();
    public DbSet<ChatMessage> ChatMessages => Set<ChatMessage>();
    public DbSet<SecurityDepositRecord> SecurityDepositRecords => Set<SecurityDepositRecord>();
    public DbSet<RoommateProfile> RoommateProfiles => Set<RoommateProfile>();
    public DbSet<RoommateRequest> RoommateRequests => Set<RoommateRequest>();
    public DbSet<NeighborhoodQuestion> NeighborhoodQuestions => Set<NeighborhoodQuestion>();
    public DbSet<NeighborhoodAnswer> NeighborhoodAnswers => Set<NeighborhoodAnswer>();
    public DbSet<VisitSlot> VisitSlots => Set<VisitSlot>();
    public DbSet<PushSubscriptionRecord> PushSubscriptions => Set<PushSubscriptionRecord>();
    public DbSet<GeoCacheEntry> GeoCacheEntries => Set<GeoCacheEntry>();
    public DbSet<ImageFingerprint> ImageFingerprints => Set<ImageFingerprint>();
    public DbSet<ManualPayment> ManualPayments => Set<ManualPayment>();
    public DbSet<ListingReport> ListingReports => Set<ListingReport>();
    public DbSet<TenancyInvite> TenancyInvites => Set<TenancyInvite>();
    public DbSet<Mess> Messes => Set<Mess>();
    public DbSet<MessMember> MessMembers => Set<MessMember>();
    public DbSet<MessMeal> MessMeals => Set<MessMeal>();
    public DbSet<MessEntry> MessEntries => Set<MessEntry>();
    public DbSet<HomeRequest> HomeRequests => Set<HomeRequest>();
    public DbSet<HomeOffer> HomeOffers => Set<HomeOffer>();
    public DbSet<VacancyWait> VacancyWaits => Set<VacancyWait>();
    public DbSet<HouseRules> HouseRules => Set<HouseRules>();
    public DbSet<HomeLogEntry> HomeLogEntries => Set<HomeLogEntry>();
    public DbSet<HomeNotice> HomeNotices => Set<HomeNotice>();
    public DbSet<RentChange> RentChanges => Set<RentChange>();
    public DbSet<FamilyLink> FamilyLinks => Set<FamilyLink>();
    public DbSet<MovePlan> MovePlans => Set<MovePlan>();
    public DbSet<MovePost> MovePosts => Set<MovePost>();
    public DbSet<MoveInterest> MoveInterests => Set<MoveInterest>();
    public DbSet<HomeGroup> HomeGroups => Set<HomeGroup>();
    public DbSet<HomeGroupMember> HomeGroupMembers => Set<HomeGroupMember>();
    public DbSet<SeatSwap> SeatSwaps => Set<SeatSwap>();
    public DbSet<SeatSwapRequest> SeatSwapRequests => Set<SeatSwapRequest>();
    public DbSet<VisitBuddyRequest> VisitBuddyRequests => Set<VisitBuddyRequest>();
    public DbSet<TenantCard> TenantCards => Set<TenantCard>();
    public DbSet<HomeReality> HomeRealities => Set<HomeReality>();
    public DbSet<HandoverPhoto> HandoverPhotos => Set<HandoverPhoto>();
    public DbSet<MeterReading> MeterReadings => Set<MeterReading>();
    public DbSet<MessDuty> MessDuties => Set<MessDuty>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        // Apply all decoupled IEntityTypeConfiguration files automatically from this assembly
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(StaySpaceDbContext).Assembly);
    }
}

