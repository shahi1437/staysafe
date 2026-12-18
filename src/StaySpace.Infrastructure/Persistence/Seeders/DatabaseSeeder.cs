using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Entities.Marketplace;
using StaySpace.Domain.Entities.Police;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Entities.Subscriptions;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.Infrastructure.Persistence.Seeders;

public static class DatabaseSeeder
{
    private static async Task BackfillCoordinatesAsync(StaySpaceDbContext context)
    {
        var missingGeoProps = await context.Properties
            .Where(p => !p.IsDeleted && (!p.Latitude.HasValue || !p.Longitude.HasValue
                // Listings from districts that were unknown earlier all sit in the middle of Dhaka.
                || (p.Latitude > 23.7807 && p.Latitude < 23.7809 && p.Longitude > 90.4070 && p.Longitude < 90.4072)))
            .ToListAsync();
        if (missingGeoProps.Count == 0) return;

        foreach (var p in missingGeoProps)
            (p.Latitude, p.Longitude) = PropertyService.ResolveCoordinates(p.City, p.Area);
        await context.SaveChangesAsync();
    }

    public static async Task EnsurePhase1SchemaAsync(StaySpaceDbContext context)
    {
        if (context.Database.IsNpgsql())
        {
            await context.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS ""AuditLogs"" (
                    ""Id"" uuid NOT NULL,
                    ""ActorId"" uuid NULL,
                    ""ActorEmail"" character varying(150) NOT NULL DEFAULT '',
                    ""Action"" character varying(80) NOT NULL,
                    ""TargetType"" character varying(60) NOT NULL DEFAULT '',
                    ""TargetId"" character varying(100) NOT NULL DEFAULT '',
                    ""Details"" character varying(500) NOT NULL DEFAULT '',
                    ""Timestamp"" timestamp with time zone NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_AuditLogs"" PRIMARY KEY (""Id"")
                );
                CREATE INDEX IF NOT EXISTS ""IX_AuditLogs_Timestamp"" ON ""AuditLogs"" (""Timestamp"");
                CREATE INDEX IF NOT EXISTS ""IX_AuditLogs_Action"" ON ""AuditLogs"" (""Action"");
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""IsSignedByOwner"" boolean NOT NULL DEFAULT true;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""IsSignedByTenant"" boolean NOT NULL DEFAULT false;
                ALTER TABLE ""RentalAgreements"" ALTER COLUMN ""SignedAt"" DROP NOT NULL;
                UPDATE ""RentalAgreements"" SET ""IsSignedByOwner"" = true, ""IsSignedByTenant"" = ""IsSigned"" WHERE ""IsSigned"" = true AND ""IsSignedByTenant"" = false;
                ALTER TABLE ""Bookings"" ADD COLUMN IF NOT EXISTS ""IsDepositPaid"" boolean NOT NULL DEFAULT false;
                ALTER TABLE ""Bookings"" ADD COLUMN IF NOT EXISTS ""DepositPaidAt"" timestamp with time zone NULL;
                ALTER TABLE ""Bookings"" ADD COLUMN IF NOT EXISTS ""DepositTransactionId"" text NULL;
                UPDATE ""Bookings"" SET ""IsDepositPaid"" = true WHERE ""Status"" = 3 AND ""IsDepositPaid"" = false;
                CREATE TABLE IF NOT EXISTS ""PaymentSessions"" (
                    ""Id"" uuid NOT NULL,
                    ""OrderId"" character varying(80) NOT NULL,
                    ""SessionToken"" character varying(120) NOT NULL,
                    ""PayerId"" uuid NOT NULL,
                    ""Purpose"" character varying(40) NOT NULL,
                    ""ReferenceId"" uuid NOT NULL,
                    ""ExpectedAmount"" numeric(18,2) NOT NULL,
                    ""Currency"" character varying(10) NOT NULL DEFAULT 'BDT',
                    ""GatewayProvider"" integer NOT NULL,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'Pending',
                    ""GatewayTransactionId"" text NULL,
                    ""ReceiptNumber"" text NULL,
                    ""FailureReason"" text NULL,
                    ""ExpiresAt"" timestamp with time zone NOT NULL,
                    ""CompletedAt"" timestamp with time zone NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_PaymentSessions"" PRIMARY KEY (""Id"")
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_PaymentSessions_OrderId"" ON ""PaymentSessions"" (""OrderId"");
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_PaymentSessions_SessionToken"" ON ""PaymentSessions"" (""SessionToken"");
                CREATE INDEX IF NOT EXISTS ""IX_PaymentSessions_Purpose_ReferenceId_Status"" ON ""PaymentSessions"" (""Purpose"", ""ReferenceId"", ""Status"");

                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""HouseHoldingNumber"" text NULL;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""FlatSizeSqFt"" integer NULL;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""RoomCount"" integer NOT NULL DEFAULT 1;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""GasBill"" numeric(18,2) NOT NULL DEFAULT 0;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""WaterBill"" numeric(18,2) NOT NULL DEFAULT 0;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""TermsAndConditions"" text NULL;

                CREATE TABLE IF NOT EXISTS ""Advertisements"" (
                    ""Id"" uuid NOT NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""OwnerId"" uuid NOT NULL,
                    ""Title"" character varying(200) NOT NULL,
                    ""Description"" text NOT NULL DEFAULT '',
                    ""MonthlyRent"" numeric(18,2) NOT NULL,
                    ""GasBill"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""WaterBill"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""SecurityDeposit"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""TermsAndConditions"" text NULL,
                    ""DurationDays"" integer NOT NULL DEFAULT 30,
                    ""PackageFee"" numeric(18,2) NOT NULL DEFAULT 500,
                    ""StartDate"" timestamp with time zone NOT NULL,
                    ""EndDate"" timestamp with time zone NOT NULL,
                    ""Status"" character varying(40) NOT NULL DEFAULT 'PendingModeration',
                    ""IsApprovedByAdmin"" boolean NOT NULL DEFAULT false,
                    ""IsBoosted"" boolean NOT NULL DEFAULT false,
                    ""BoostExpiresAt"" timestamp with time zone NULL,
                    ""BoostPriority"" integer NOT NULL DEFAULT 0,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_Advertisements"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_Advertisements_Properties_PropertyId"" FOREIGN KEY (""PropertyId"") REFERENCES ""Properties"" (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_Advertisements_Status_IsApprovedByAdmin_IsBoosted_EndDate"" ON ""Advertisements"" (""Status"", ""IsApprovedByAdmin"", ""IsBoosted"", ""EndDate"");

                CREATE TABLE IF NOT EXISTS ""AdvertisementBoosts"" (
                    ""Id"" uuid NOT NULL,
                    ""AdvertisementId"" uuid NOT NULL,
                    ""OwnerId"" uuid NOT NULL,
                    ""BoostPlanName"" character varying(100) NOT NULL,
                    ""BoostDays"" integer NOT NULL,
                    ""PriorityScore"" integer NOT NULL,
                    ""TotalCost"" numeric(18,2) NOT NULL,
                    ""StartDate"" timestamp with time zone NOT NULL,
                    ""EndDate"" timestamp with time zone NOT NULL,
                    ""IsPaid"" boolean NOT NULL DEFAULT false,
                    ""IsActive"" boolean NOT NULL DEFAULT false,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_AdvertisementBoosts"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_AdvertisementBoosts_Advertisements_AdvertisementId"" FOREIGN KEY (""AdvertisementId"") REFERENCES ""Advertisements"" (""Id"") ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ""AdvertisementPayments"" (
                    ""Id"" uuid NOT NULL,
                    ""AdvertisementId"" uuid NOT NULL,
                    ""AdvertisementBoostId"" uuid NULL,
                    ""PayerId"" uuid NOT NULL,
                    ""PaymentType"" character varying(40) NOT NULL,
                    ""Amount"" numeric(18,2) NOT NULL,
                    ""PaymentMethod"" integer NOT NULL,
                    ""TransactionId"" character varying(100) NOT NULL,
                    ""ReceiptNumber"" character varying(60) NOT NULL,
                    ""PaidAt"" timestamp with time zone NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_AdvertisementPayments"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_AdvertisementPayments_Advertisements_AdvertisementId"" FOREIGN KEY (""AdvertisementId"") REFERENCES ""Advertisements"" (""Id"") ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ""Refunds"" (
                    ""Id"" uuid NOT NULL,
                    ""AdvertisementId"" uuid NOT NULL,
                    ""OwnerId"" uuid NOT NULL,
                    ""TotalPaidAmount"" numeric(18,2) NOT NULL,
                    ""TotalDays"" integer NOT NULL,
                    ""UsedDays"" integer NOT NULL,
                    ""RemainingDays"" integer NOT NULL,
                    ""RefundAmount"" numeric(18,2) NOT NULL,
                    ""Status"" character varying(40) NOT NULL DEFAULT 'Pending',
                    ""Reason"" character varying(300) NOT NULL DEFAULT '',
                    ""ProcessedByAdminId"" uuid NULL,
                    ""ProcessedAt"" timestamp with time zone NULL,
                    ""AdminNote"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_Refunds"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_Refunds_Advertisements_AdvertisementId"" FOREIGN KEY (""AdvertisementId"") REFERENCES ""Advertisements"" (""Id"") ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ""TenantProfiles"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""NidNumber"" character varying(40) NOT NULL DEFAULT '',
                    ""FatherOrMotherName"" character varying(150) NOT NULL DEFAULT '',
                    ""PermanentAddress"" character varying(400) NOT NULL DEFAULT '',
                    ""EmergencyContactName"" character varying(120) NOT NULL DEFAULT '',
                    ""EmergencyContactPhone"" character varying(30) NOT NULL DEFAULT '',
                    ""OccupationOrInstitution"" character varying(150) NOT NULL DEFAULT '',
                    ""DateOfBirth"" timestamp with time zone NULL,
                    ""VerificationStatus"" character varying(30) NOT NULL DEFAULT 'Unverified',
                    ""AdminNote"" text NULL,
                    ""VerifiedAt"" timestamp with time zone NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_TenantProfiles"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_TenantProfiles_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_TenantProfiles_UserId"" ON ""TenantProfiles"" (""UserId"");
                CREATE INDEX IF NOT EXISTS ""IX_TenantProfiles_NidNumber"" ON ""TenantProfiles"" (""NidNumber"");

                CREATE TABLE IF NOT EXISTS ""TenantDocuments"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""DocumentType"" character varying(40) NOT NULL,
                    ""FileUrl"" character varying(500) NOT NULL,
                    ""DocumentNumber"" character varying(60) NULL,
                    ""VerificationStatus"" character varying(30) NOT NULL DEFAULT 'Pending',
                    ""AdminNote"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_TenantDocuments"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_TenantDocuments_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ""TenantOccupancyHistories"" (
                    ""Id"" uuid NOT NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""RoomId"" uuid NULL,
                    ""SeatId"" uuid NULL,
                    ""RoomNumber"" character varying(40) NULL,
                    ""SeatLabel"" character varying(60) NULL,
                    ""TenantUserId"" uuid NULL,
                    ""TenantFullName"" character varying(150) NOT NULL,
                    ""TenantPhone"" character varying(30) NOT NULL DEFAULT '',
                    ""TenantEmail"" character varying(150) NULL,
                    ""TenantNidNumber"" character varying(40) NOT NULL DEFAULT '',
                    ""PermanentAddress"" text NULL,
                    ""EmergencyContactPhone"" text NULL,
                    ""MonthlyRent"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""MoveInDate"" timestamp with time zone NOT NULL,
                    ""MoveOutDate"" timestamp with time zone NULL,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'Active',
                    ""Notes"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_TenantOccupancyHistories"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_TenantOccupancyHistories_Properties_PropertyId"" FOREIGN KEY (""PropertyId"") REFERENCES ""Properties"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_TenantOccupancyHistories_Users_TenantUserId"" FOREIGN KEY (""TenantUserId"") REFERENCES ""Users"" (""Id"") ON DELETE SET NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_TenantOccupancyHistories_TenantNidNumber"" ON ""TenantOccupancyHistories"" (""TenantNidNumber"");
                CREATE INDEX IF NOT EXISTS ""IX_TenantOccupancyHistories_TenantPhone"" ON ""TenantOccupancyHistories"" (""TenantPhone"");

                CREATE TABLE IF NOT EXISTS ""PoliceOfficerProfiles"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""BadgeNumber"" character varying(60) NOT NULL,
                    ""Rank"" character varying(80) NOT NULL DEFAULT 'Sub-Inspector',
                    ""ThanaName"" character varying(150) NOT NULL,
                    ""District"" character varying(80) NOT NULL DEFAULT 'Dhaka',
                    ""VerificationStatus"" character varying(30) NOT NULL DEFAULT 'Pending',
                    ""VerifiedByAdminId"" uuid NULL,
                    ""VerifiedAt"" timestamp with time zone NULL,
                    ""AdminNote"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_PoliceOfficerProfiles"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_PoliceOfficerProfiles_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_PoliceOfficerProfiles_UserId"" ON ""PoliceOfficerProfiles"" (""UserId"");

                CREATE TABLE IF NOT EXISTS ""PoliceAccessRequests"" (
                    ""Id"" uuid NOT NULL,
                    ""OfficerUserId"" uuid NOT NULL,
                    ""CaseReferenceNumber"" character varying(80) NOT NULL DEFAULT '',
                    ""Reason"" character varying(400) NOT NULL,
                    ""QueryType"" character varying(30) NOT NULL DEFAULT 'All',
                    ""SearchQuery"" character varying(150) NOT NULL DEFAULT '',
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_PoliceAccessRequests"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_PoliceAccessRequests_Users_OfficerUserId"" FOREIGN KEY (""OfficerUserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ""PoliceAccessLogs"" (
                    ""Id"" uuid NOT NULL,
                    ""AccessRequestId"" uuid NOT NULL,
                    ""OfficerUserId"" uuid NOT NULL,
                    ""OfficerEmail"" character varying(150) NOT NULL DEFAULT '',
                    ""BadgeNumber"" character varying(60) NOT NULL DEFAULT '',
                    ""ThanaName"" character varying(150) NOT NULL DEFAULT '',
                    ""QueryType"" character varying(30) NOT NULL DEFAULT '',
                    ""SearchQuery"" character varying(150) NOT NULL DEFAULT '',
                    ""Reason"" character varying(400) NOT NULL DEFAULT '',
                    ""MatchedCount"" integer NOT NULL DEFAULT 0,
                    ""AccessedAt"" timestamp with time zone NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_PoliceAccessLogs"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_PoliceAccessLogs_PoliceAccessRequests_AccessRequestId"" FOREIGN KEY (""AccessRequestId"") REFERENCES ""PoliceAccessRequests"" (""Id"") ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ""Favorites"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_Favorites"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_Favorites_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_Favorites_Properties_PropertyId"" FOREIGN KEY (""PropertyId"") REFERENCES ""Properties"" (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_Favorites_UserId_PropertyId"" ON ""Favorites"" (""UserId"", ""PropertyId"");

                CREATE TABLE IF NOT EXISTS ""PropertyReviews"" (
                    ""Id"" uuid NOT NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""ReviewerId"" uuid NOT NULL,
                    ""Rating"" integer NOT NULL,
                    ""Comment"" character varying(1000) NOT NULL DEFAULT '',
                    ""IsVerifiedTenant"" boolean NOT NULL DEFAULT true,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_PropertyReviews"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_PropertyReviews_Properties_PropertyId"" FOREIGN KEY (""PropertyId"") REFERENCES ""Properties"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_PropertyReviews_Users_ReviewerId"" FOREIGN KEY (""ReviewerId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_PropertyReviews_PropertyId_ReviewerId"" ON ""PropertyReviews"" (""PropertyId"", ""ReviewerId"");

                CREATE TABLE IF NOT EXISTS ""Notifications"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""Title"" character varying(160) NOT NULL,
                    ""Message"" character varying(500) NOT NULL,
                    ""Category"" character varying(40) NOT NULL DEFAULT 'System',
                    ""TargetUrl"" character varying(200) NULL,
                    ""IsRead"" boolean NOT NULL DEFAULT false,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_Notifications"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_Notifications_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_Notifications_UserId_IsRead_CreatedAt"" ON ""Notifications"" (""UserId"", ""IsRead"", ""CreatedAt"");

                CREATE TABLE IF NOT EXISTS ""NotificationPreferences"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""NearbyAlertsEnabled"" boolean NOT NULL DEFAULT true,
                    ""BookingAlertsEnabled"" boolean NOT NULL DEFAULT true,
                    ""PaymentAlertsEnabled"" boolean NOT NULL DEFAULT true,
                    ""EmailDigestEnabled"" boolean NOT NULL DEFAULT false,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_NotificationPreferences"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_NotificationPreferences_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_NotificationPreferences_UserId"" ON ""NotificationPreferences"" (""UserId"");

                CREATE TABLE IF NOT EXISTS ""SavedSearches"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""Label"" character varying(120) NOT NULL,
                    ""City"" character varying(80) NULL,
                    ""Area"" character varying(80) NULL,
                    ""MaxRent"" numeric(18,2) NULL,
                    ""Latitude"" double precision NULL,
                    ""Longitude"" double precision NULL,
                    ""RadiusKm"" double precision NOT NULL DEFAULT 10,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_SavedSearches"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_SavedSearches_Users_UserId"" FOREIGN KEY (""UserId"") REFERENCES ""Users"" (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_Properties_Search_Perf"" ON ""Properties"" (""IsApproved"", ""IsActive"", ""IsDeleted"", ""City"", ""BaseRent"");

                CREATE TABLE IF NOT EXISTS ""VacateNotices"" (
                    ""Id"" uuid NOT NULL,
                    ""TenantId"" uuid NOT NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""OwnerId"" uuid NOT NULL,
                    ""RoomId"" uuid NULL,
                    ""SeatId"" uuid NULL,
                    ""RoomNumber"" character varying(40) NULL,
                    ""SeatLabel"" character varying(60) NULL,
                    ""MonthlyRent"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""BookingId"" uuid NULL,
                    ""OccupancyHistoryId"" uuid NULL,
                    ""RequestedMoveOutDate"" timestamp with time zone NOT NULL,
                    ""SubmittedAt"" timestamp with time zone NOT NULL,
                    ""Reason"" character varying(50) NOT NULL DEFAULT 'Relocation',
                    ""Comments"" character varying(1000) NULL,
                    ""ForwardingPhone"" character varying(30) NULL,
                    ""IsEarlyLeaveException"" boolean NOT NULL DEFAULT false,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'PendingReview',
                    ""OwnerAcknowledgedAt"" timestamp with time zone NULL,
                    ""OwnerNote"" character varying(500) NULL,
                    ""ReviewedByAdminId"" uuid NULL,
                    ""AdminNote"" character varying(500) NULL,
                    ""LinkedAdvertisementId"" uuid NULL,
                    ""AdPublishedAt"" timestamp with time zone NULL,
                    ""CompletedAt"" timestamp with time zone NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_VacateNotices"" PRIMARY KEY (""Id""),
                    CONSTRAINT ""FK_VacateNotices_Users_TenantId"" FOREIGN KEY (""TenantId"") REFERENCES ""Users"" (""Id"") ON DELETE RESTRICT,
                    CONSTRAINT ""FK_VacateNotices_Users_OwnerId"" FOREIGN KEY (""OwnerId"") REFERENCES ""Users"" (""Id"") ON DELETE RESTRICT,
                    CONSTRAINT ""FK_VacateNotices_Properties_PropertyId"" FOREIGN KEY (""PropertyId"") REFERENCES ""Properties"" (""Id"") ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS ""IX_VacateNotices_TenantId_Status"" ON ""VacateNotices"" (""TenantId"", ""Status"");
                CREATE INDEX IF NOT EXISTS ""IX_VacateNotices_OwnerId_Status"" ON ""VacateNotices"" (""OwnerId"", ""Status"");
                CREATE INDEX IF NOT EXISTS ""IX_VacateNotices_PropertyId_Status"" ON ""VacateNotices"" (""PropertyId"", ""Status"");
                CREATE INDEX IF NOT EXISTS ""IX_VacateNotices_RequestedMoveOutDate"" ON ""VacateNotices"" (""RequestedMoveOutDate"");

                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""IsEmailVerified"" boolean NOT NULL DEFAULT true;
                ALTER TABLE ""Users"" ADD COLUMN IF NOT EXISTS ""EmailVerifiedAt"" timestamp with time zone NULL;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""VerificationCode"" character varying(60) NULL;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""DocumentHash"" character varying(128) NULL;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""OwnerSignedIp"" character varying(64) NULL;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""TenantSignedIp"" character varying(64) NULL;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""OwnerSignedAt"" timestamp with time zone NULL;
                ALTER TABLE ""RentalAgreements"" ADD COLUMN IF NOT EXISTS ""TenantSignedAt"" timestamp with time zone NULL;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""IsPoliceVerified"" boolean NOT NULL DEFAULT false;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""PoliceVerifiedAt"" timestamp with time zone NULL;
                ALTER TABLE ""Properties"" ADD COLUMN IF NOT EXISTS ""PoliceVerificationExpiresAt"" timestamp with time zone NULL;

                CREATE TABLE IF NOT EXISTS ""EmailOtpRecords"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NULL,
                    ""Email"" character varying(150) NOT NULL,
                    ""Purpose"" character varying(40) NOT NULL,
                    ""OtpHash"" character varying(128) NOT NULL,
                    ""ExpiresAt"" timestamp with time zone NOT NULL,
                    ""AttemptCount"" integer NOT NULL DEFAULT 0,
                    ""ConsumedAt"" timestamp with time zone NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_EmailOtpRecords"" PRIMARY KEY (""Id"")
                );
                CREATE INDEX IF NOT EXISTS ""IX_EmailOtpRecords_Email_Purpose_ConsumedAt"" ON ""EmailOtpRecords"" (""Email"", ""Purpose"", ""ConsumedAt"");

                CREATE TABLE IF NOT EXISTS ""SafetyProfiles"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""TrustedContact1Name"" character varying(120) NOT NULL DEFAULT '',
                    ""TrustedContact1Phone"" character varying(30) NOT NULL DEFAULT '',
                    ""TrustedContact2Name"" character varying(120) NULL,
                    ""TrustedContact2Phone"" character varying(30) NULL,
                    ""ShareLocationWithConsent"" boolean NOT NULL DEFAULT false,
                    ""SoloModeEnabled"" boolean NOT NULL DEFAULT true,
                    ""DefaultCheckInMinutes"" integer NOT NULL DEFAULT 60,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_SafetyProfiles"" PRIMARY KEY (""Id"")
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_SafetyProfiles_UserId"" ON ""SafetyProfiles"" (""UserId"");

                CREATE TABLE IF NOT EXISTS ""SafetyCheckIns"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""DestinationLabel"" character varying(200) NOT NULL DEFAULT 'Safe Check-In',
                    ""StartedAt"" timestamp with time zone NOT NULL,
                    ""ExpectedCheckInAt"" timestamp with time zone NOT NULL,
                    ""ConfirmedOkAt"" timestamp with time zone NULL,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'Active',
                    ""ConsentLatitude"" double precision NULL,
                    ""ConsentLongitude"" double precision NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_SafetyCheckIns"" PRIMARY KEY (""Id"")
                );
                CREATE INDEX IF NOT EXISTS ""IX_SafetyCheckIns_UserId_Status"" ON ""SafetyCheckIns"" (""UserId"", ""Status"");

                CREATE TABLE IF NOT EXISTS ""SosAlerts"" (
                    ""Id"" uuid NOT NULL,
                    ""UserId"" uuid NOT NULL,
                    ""TriggeredVia"" character varying(30) NOT NULL DEFAULT 'OneTapSOS',
                    ""Latitude"" double precision NULL,
                    ""Longitude"" double precision NULL,
                    ""Message"" character varying(500) NOT NULL DEFAULT '',
                    ""WhatsAppShareUrl"" character varying(500) NULL,
                    ""TelegramShareUrl"" character varying(500) NULL,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'Active',
                    ""ResolvedByAdminId"" uuid NULL,
                    ""ResolvedAt"" timestamp with time zone NULL,
                    ""AdminNote"" character varying(500) NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_SosAlerts"" PRIMARY KEY (""Id"")
                );
                CREATE INDEX IF NOT EXISTS ""IX_SosAlerts_UserId_Status"" ON ""SosAlerts"" (""UserId"", ""Status"");

                CREATE TABLE IF NOT EXISTS ""ChatConversations"" (
                    ""Id"" uuid NOT NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""ParticipantUserId"" uuid NOT NULL,
                    ""OwnerId"" uuid NOT NULL,
                    ""LastMessagePreview"" character varying(300) NULL,
                    ""LastMessageAt"" timestamp with time zone NOT NULL,
                    ""AllowContactReveal"" boolean NOT NULL DEFAULT false,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_ChatConversations"" PRIMARY KEY (""Id"")
                );
                ALTER TABLE ""ChatConversations"" ADD COLUMN IF NOT EXISTS ""ParticipantUserId"" uuid NULL;
                ALTER TABLE ""ChatConversations"" ADD COLUMN IF NOT EXISTS ""LastMessagePreview"" character varying(300) NULL;
                ALTER TABLE ""ChatConversations"" ADD COLUMN IF NOT EXISTS ""AllowContactReveal"" boolean NOT NULL DEFAULT false;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ChatConversations' AND column_name = 'ParticipantId') THEN
                        UPDATE ""ChatConversations"" SET ""ParticipantUserId"" = ""ParticipantId"" WHERE ""ParticipantUserId"" IS NULL;
                        ALTER TABLE ""ChatConversations"" ALTER COLUMN ""ParticipantId"" DROP NOT NULL;
                    END IF;
                    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ChatConversations' AND column_name = 'ParticipantRole') THEN
                        ALTER TABLE ""ChatConversations"" ALTER COLUMN ""ParticipantRole"" DROP NOT NULL;
                    END IF;
                END $$;
                UPDATE ""ChatConversations"" SET ""PropertyId"" = '00000000-0000-0000-0000-000000000000' WHERE ""PropertyId"" IS NULL;
                UPDATE ""ChatConversations"" SET ""ParticipantUserId"" = '00000000-0000-0000-0000-000000000000' WHERE ""ParticipantUserId"" IS NULL;
                ALTER TABLE ""ChatConversations"" ALTER COLUMN ""PropertyId"" SET NOT NULL;
                ALTER TABLE ""ChatConversations"" ALTER COLUMN ""ParticipantUserId"" SET NOT NULL;
                CREATE INDEX IF NOT EXISTS ""IX_ChatConversations_PropertyId_ParticipantUserId_OwnerId"" ON ""ChatConversations"" (""PropertyId"", ""ParticipantUserId"", ""OwnerId"");

                CREATE TABLE IF NOT EXISTS ""ChatMessages"" (
                    ""Id"" uuid NOT NULL,
                    ""ConversationId"" uuid NOT NULL,
                    ""SenderId"" uuid NOT NULL,
                    ""Body"" character varying(1500) NOT NULL DEFAULT '',
                    ""ContainsMaskedContact"" boolean NOT NULL DEFAULT false,
                    ""SentAt"" timestamp with time zone NOT NULL,
                    ""IsRead"" boolean NOT NULL DEFAULT false,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_ChatMessages"" PRIMARY KEY (""Id"")
                );
                ALTER TABLE ""ChatMessages"" ADD COLUMN IF NOT EXISTS ""ContainsMaskedContact"" boolean NOT NULL DEFAULT false;
                ALTER TABLE ""ChatMessages"" ADD COLUMN IF NOT EXISTS ""SentAt"" timestamp with time zone NULL;
                UPDATE ""ChatMessages"" SET ""SentAt"" = COALESCE(""SentAt"", ""CreatedAt"", NOW()) WHERE ""SentAt"" IS NULL;
                ALTER TABLE ""ChatMessages"" ALTER COLUMN ""SentAt"" SET NOT NULL;
                CREATE INDEX IF NOT EXISTS ""IX_ChatMessages_ConversationId_SentAt"" ON ""ChatMessages"" (""ConversationId"", ""SentAt"");

                CREATE TABLE IF NOT EXISTS ""SecurityDepositRecords"" (
                    ""Id"" uuid NOT NULL,
                    ""BookingId"" uuid NULL,
                    ""PropertyId"" uuid NOT NULL,
                    ""TenantId"" uuid NOT NULL,
                    ""OwnerId"" uuid NOT NULL,
                    ""InitialAmount"" numeric(18,2) NOT NULL,
                    ""ProposedDeduction"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""RefundedAmount"" numeric(18,2) NOT NULL DEFAULT 0,
                    ""Status"" character varying(30) NOT NULL DEFAULT 'Held',
                    ""DeductionReason"" character varying(600) NULL,
                    ""OwnerProofImagesCsv"" text NULL,
                    ""TenantConfirmed"" boolean NOT NULL DEFAULT false,
                    ""DisputeReason"" character varying(600) NULL,
                    ""TenantProofImagesCsv"" text NULL,
                    ""DisputedAt"" timestamp with time zone NULL,
                    ""ResolvedByAdminId"" uuid NULL,
                    ""AdminAwardedRefund"" numeric(18,2) NULL,
                    ""AdminDecisionNote"" character varying(600) NULL,
                    ""ResolvedAt"" timestamp with time zone NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsDeleted"" boolean NOT NULL DEFAULT false,
                    CONSTRAINT ""PK_SecurityDepositRecords"" PRIMARY KEY (""Id"")
                );
                CREATE INDEX IF NOT EXISTS ""IX_SecurityDepositRecords_TenantId_Status"" ON ""SecurityDepositRecords"" (""TenantId"", ""Status"");
                CREATE INDEX IF NOT EXISTS ""IX_SecurityDepositRecords_OwnerId_Status"" ON ""SecurityDepositRecords"" (""OwnerId"", ""Status"");
            ");
        }
        else if (context.Database.IsSqlite())
        {
            await context.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS ""AuditLogs"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""ActorId"" TEXT NULL,
                    ""ActorEmail"" TEXT NOT NULL DEFAULT '',
                    ""Action"" TEXT NOT NULL,
                    ""TargetType"" TEXT NOT NULL DEFAULT '',
                    ""TargetId"" TEXT NOT NULL DEFAULT '',
                    ""Details"" TEXT NOT NULL DEFAULT '',
                    ""Timestamp"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""PaymentSessions"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""OrderId"" TEXT NOT NULL UNIQUE,
                    ""SessionToken"" TEXT NOT NULL UNIQUE,
                    ""PayerId"" TEXT NOT NULL,
                    ""Purpose"" TEXT NOT NULL,
                    ""ReferenceId"" TEXT NOT NULL,
                    ""ExpectedAmount"" TEXT NOT NULL,
                    ""Currency"" TEXT NOT NULL DEFAULT 'BDT',
                    ""GatewayProvider"" INTEGER NOT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Pending',
                    ""GatewayTransactionId"" TEXT NULL,
                    ""ReceiptNumber"" TEXT NULL,
                    ""FailureReason"" TEXT NULL,
                    ""ExpiresAt"" TEXT NOT NULL,
                    ""CompletedAt"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""Advertisements"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""PropertyId"" TEXT NOT NULL,
                    ""OwnerId"" TEXT NOT NULL,
                    ""Title"" TEXT NOT NULL,
                    ""Description"" TEXT NOT NULL DEFAULT '',
                    ""MonthlyRent"" TEXT NOT NULL,
                    ""GasBill"" TEXT NOT NULL DEFAULT '0',
                    ""WaterBill"" TEXT NOT NULL DEFAULT '0',
                    ""SecurityDeposit"" TEXT NOT NULL DEFAULT '0',
                    ""TermsAndConditions"" TEXT NULL,
                    ""DurationDays"" INTEGER NOT NULL DEFAULT 30,
                    ""PackageFee"" TEXT NOT NULL DEFAULT '500',
                    ""StartDate"" TEXT NOT NULL,
                    ""EndDate"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'PendingModeration',
                    ""IsApprovedByAdmin"" INTEGER NOT NULL DEFAULT 0,
                    ""IsBoosted"" INTEGER NOT NULL DEFAULT 0,
                    ""BoostExpiresAt"" TEXT NULL,
                    ""BoostPriority"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""AdvertisementBoosts"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""AdvertisementId"" TEXT NOT NULL,
                    ""OwnerId"" TEXT NOT NULL,
                    ""BoostPlanName"" TEXT NOT NULL,
                    ""BoostDays"" INTEGER NOT NULL,
                    ""PriorityScore"" INTEGER NOT NULL,
                    ""TotalCost"" TEXT NOT NULL,
                    ""StartDate"" TEXT NOT NULL,
                    ""EndDate"" TEXT NOT NULL,
                    ""IsPaid"" INTEGER NOT NULL DEFAULT 0,
                    ""IsActive"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""AdvertisementPayments"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""AdvertisementId"" TEXT NOT NULL,
                    ""AdvertisementBoostId"" TEXT NULL,
                    ""PayerId"" TEXT NOT NULL,
                    ""PaymentType"" TEXT NOT NULL,
                    ""Amount"" TEXT NOT NULL,
                    ""PaymentMethod"" INTEGER NOT NULL,
                    ""TransactionId"" TEXT NOT NULL,
                    ""ReceiptNumber"" TEXT NOT NULL,
                    ""PaidAt"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""Refunds"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""AdvertisementId"" TEXT NOT NULL,
                    ""OwnerId"" TEXT NOT NULL,
                    ""TotalPaidAmount"" TEXT NOT NULL,
                    ""TotalDays"" INTEGER NOT NULL,
                    ""UsedDays"" INTEGER NOT NULL,
                    ""RemainingDays"" INTEGER NOT NULL,
                    ""RefundAmount"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Pending',
                    ""Reason"" TEXT NOT NULL DEFAULT '',
                    ""ProcessedByAdminId"" TEXT NULL,
                    ""ProcessedAt"" TEXT NULL,
                    ""AdminNote"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""TenantProfiles"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL UNIQUE,
                    ""NidNumber"" TEXT NOT NULL DEFAULT '',
                    ""FatherOrMotherName"" TEXT NOT NULL DEFAULT '',
                    ""PermanentAddress"" TEXT NOT NULL DEFAULT '',
                    ""EmergencyContactName"" TEXT NOT NULL DEFAULT '',
                    ""EmergencyContactPhone"" TEXT NOT NULL DEFAULT '',
                    ""OccupationOrInstitution"" TEXT NOT NULL DEFAULT '',
                    ""DateOfBirth"" TEXT NULL,
                    ""VerificationStatus"" TEXT NOT NULL DEFAULT 'Unverified',
                    ""AdminNote"" TEXT NULL,
                    ""VerifiedAt"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""TenantDocuments"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL,
                    ""DocumentType"" TEXT NOT NULL,
                    ""FileUrl"" TEXT NOT NULL,
                    ""DocumentNumber"" TEXT NULL,
                    ""VerificationStatus"" TEXT NOT NULL DEFAULT 'Pending',
                    ""AdminNote"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""TenantOccupancyHistories"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""PropertyId"" TEXT NOT NULL,
                    ""RoomId"" TEXT NULL,
                    ""SeatId"" TEXT NULL,
                    ""RoomNumber"" TEXT NULL,
                    ""SeatLabel"" TEXT NULL,
                    ""TenantUserId"" TEXT NULL,
                    ""TenantFullName"" TEXT NOT NULL,
                    ""TenantPhone"" TEXT NOT NULL DEFAULT '',
                    ""TenantEmail"" TEXT NULL,
                    ""TenantNidNumber"" TEXT NOT NULL DEFAULT '',
                    ""PermanentAddress"" TEXT NULL,
                    ""EmergencyContactPhone"" TEXT NULL,
                    ""MonthlyRent"" TEXT NOT NULL DEFAULT '0',
                    ""MoveInDate"" TEXT NOT NULL,
                    ""MoveOutDate"" TEXT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Active',
                    ""Notes"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""PoliceOfficerProfiles"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL UNIQUE,
                    ""BadgeNumber"" TEXT NOT NULL,
                    ""Rank"" TEXT NOT NULL DEFAULT 'Sub-Inspector',
                    ""ThanaName"" TEXT NOT NULL,
                    ""District"" TEXT NOT NULL DEFAULT 'Dhaka',
                    ""VerificationStatus"" TEXT NOT NULL DEFAULT 'Pending',
                    ""VerifiedByAdminId"" TEXT NULL,
                    ""VerifiedAt"" TEXT NULL,
                    ""AdminNote"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""PoliceAccessRequests"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""OfficerUserId"" TEXT NOT NULL,
                    ""CaseReferenceNumber"" TEXT NOT NULL DEFAULT '',
                    ""Reason"" TEXT NOT NULL,
                    ""QueryType"" TEXT NOT NULL DEFAULT 'All',
                    ""SearchQuery"" TEXT NOT NULL DEFAULT '',
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""PoliceAccessLogs"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""AccessRequestId"" TEXT NOT NULL,
                    ""OfficerUserId"" TEXT NOT NULL,
                    ""OfficerEmail"" TEXT NOT NULL DEFAULT '',
                    ""BadgeNumber"" TEXT NOT NULL DEFAULT '',
                    ""ThanaName"" TEXT NOT NULL DEFAULT '',
                    ""QueryType"" TEXT NOT NULL DEFAULT '',
                    ""SearchQuery"" TEXT NOT NULL DEFAULT '',
                    ""Reason"" TEXT NOT NULL DEFAULT '',
                    ""MatchedCount"" INTEGER NOT NULL DEFAULT 0,
                    ""AccessedAt"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""Favorites"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL,
                    ""PropertyId"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_Favorites_UserId_PropertyId"" ON ""Favorites"" (""UserId"", ""PropertyId"");
                CREATE TABLE IF NOT EXISTS ""PropertyReviews"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""PropertyId"" TEXT NOT NULL,
                    ""ReviewerId"" TEXT NOT NULL,
                    ""Rating"" INTEGER NOT NULL,
                    ""Comment"" TEXT NOT NULL DEFAULT '',
                    ""IsVerifiedTenant"" INTEGER NOT NULL DEFAULT 1,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ""IX_PropertyReviews_PropertyId_ReviewerId"" ON ""PropertyReviews"" (""PropertyId"", ""ReviewerId"");
                CREATE TABLE IF NOT EXISTS ""Notifications"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL,
                    ""Title"" TEXT NOT NULL,
                    ""Message"" TEXT NOT NULL,
                    ""Category"" TEXT NOT NULL DEFAULT 'System',
                    ""TargetUrl"" TEXT NULL,
                    ""IsRead"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""NotificationPreferences"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL UNIQUE,
                    ""NearbyAlertsEnabled"" INTEGER NOT NULL DEFAULT 1,
                    ""BookingAlertsEnabled"" INTEGER NOT NULL DEFAULT 1,
                    ""PaymentAlertsEnabled"" INTEGER NOT NULL DEFAULT 1,
                    ""EmailDigestEnabled"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""SavedSearches"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL,
                    ""Label"" TEXT NOT NULL,
                    ""City"" TEXT NULL,
                    ""Area"" TEXT NULL,
                    ""MaxRent"" TEXT NULL,
                    ""Latitude"" REAL NULL,
                    ""Longitude"" REAL NULL,
                    ""RadiusKm"" REAL NOT NULL DEFAULT 10,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS ""IX_Properties_Search_Perf"" ON ""Properties"" (""IsApproved"", ""IsActive"", ""IsDeleted"", ""City"", ""BaseRent"");

                CREATE TABLE IF NOT EXISTS ""VacateNotices"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""TenantId"" TEXT NOT NULL,
                    ""PropertyId"" TEXT NOT NULL,
                    ""OwnerId"" TEXT NOT NULL,
                    ""RoomId"" TEXT NULL,
                    ""SeatId"" TEXT NULL,
                    ""RoomNumber"" TEXT NULL,
                    ""SeatLabel"" TEXT NULL,
                    ""MonthlyRent"" TEXT NOT NULL DEFAULT '0',
                    ""BookingId"" TEXT NULL,
                    ""OccupancyHistoryId"" TEXT NULL,
                    ""RequestedMoveOutDate"" TEXT NOT NULL,
                    ""SubmittedAt"" TEXT NOT NULL,
                    ""Reason"" TEXT NOT NULL DEFAULT 'Relocation',
                    ""Comments"" TEXT NULL,
                    ""ForwardingPhone"" TEXT NULL,
                    ""IsEarlyLeaveException"" INTEGER NOT NULL DEFAULT 0,
                    ""Status"" TEXT NOT NULL DEFAULT 'PendingReview',
                    ""OwnerAcknowledgedAt"" TEXT NULL,
                    ""OwnerNote"" TEXT NULL,
                    ""ReviewedByAdminId"" TEXT NULL,
                    ""AdminNote"" TEXT NULL,
                    ""LinkedAdvertisementId"" TEXT NULL,
                    ""AdPublishedAt"" TEXT NULL,
                    ""CompletedAt"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS ""EmailOtpRecords"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NULL,
                    ""Email"" TEXT NOT NULL,
                    ""Purpose"" TEXT NOT NULL,
                    ""OtpHash"" TEXT NOT NULL,
                    ""ExpiresAt"" TEXT NOT NULL,
                    ""AttemptCount"" INTEGER NOT NULL DEFAULT 0,
                    ""ConsumedAt"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""SafetyProfiles"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL UNIQUE,
                    ""TrustedContact1Name"" TEXT NOT NULL DEFAULT '',
                    ""TrustedContact1Phone"" TEXT NOT NULL DEFAULT '',
                    ""TrustedContact2Name"" TEXT NULL,
                    ""TrustedContact2Phone"" TEXT NULL,
                    ""ShareLocationWithConsent"" INTEGER NOT NULL DEFAULT 0,
                    ""SoloModeEnabled"" INTEGER NOT NULL DEFAULT 1,
                    ""DefaultCheckInMinutes"" INTEGER NOT NULL DEFAULT 60,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""SafetyCheckIns"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL,
                    ""DestinationLabel"" TEXT NOT NULL DEFAULT 'Safe Check-In',
                    ""StartedAt"" TEXT NOT NULL,
                    ""ExpectedCheckInAt"" TEXT NOT NULL,
                    ""ConfirmedOkAt"" TEXT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Active',
                    ""ConsentLatitude"" REAL NULL,
                    ""ConsentLongitude"" REAL NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""SosAlerts"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""UserId"" TEXT NOT NULL,
                    ""TriggeredVia"" TEXT NOT NULL DEFAULT 'OneTapSOS',
                    ""Latitude"" REAL NULL,
                    ""Longitude"" REAL NULL,
                    ""Message"" TEXT NOT NULL DEFAULT '',
                    ""WhatsAppShareUrl"" TEXT NULL,
                    ""TelegramShareUrl"" TEXT NULL,
                    ""Status"" TEXT NOT NULL DEFAULT 'Active',
                    ""ResolvedByAdminId"" TEXT NULL,
                    ""ResolvedAt"" TEXT NULL,
                    ""AdminNote"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""ChatConversations"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""PropertyId"" TEXT NOT NULL,
                    ""ParticipantUserId"" TEXT NOT NULL,
                    ""OwnerId"" TEXT NOT NULL,
                    ""LastMessagePreview"" TEXT NULL,
                    ""LastMessageAt"" TEXT NOT NULL,
                    ""AllowContactReveal"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""ChatMessages"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""ConversationId"" TEXT NOT NULL,
                    ""SenderId"" TEXT NOT NULL,
                    ""Body"" TEXT NOT NULL DEFAULT '',
                    ""ContainsMaskedContact"" INTEGER NOT NULL DEFAULT 0,
                    ""SentAt"" TEXT NOT NULL,
                    ""IsRead"" INTEGER NOT NULL DEFAULT 0,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS ""SecurityDepositRecords"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""BookingId"" TEXT NULL,
                    ""PropertyId"" TEXT NOT NULL,
                    ""TenantId"" TEXT NOT NULL,
                    ""OwnerId"" TEXT NOT NULL,
                    ""InitialAmount"" TEXT NOT NULL DEFAULT '0',
                    ""ProposedDeduction"" TEXT NOT NULL DEFAULT '0',
                    ""RefundedAmount"" TEXT NOT NULL DEFAULT '0',
                    ""Status"" TEXT NOT NULL DEFAULT 'Held',
                    ""DeductionReason"" TEXT NULL,
                    ""OwnerProofImagesCsv"" TEXT NULL,
                    ""TenantConfirmed"" INTEGER NOT NULL DEFAULT 0,
                    ""DisputeReason"" TEXT NULL,
                    ""TenantProofImagesCsv"" TEXT NULL,
                    ""DisputedAt"" TEXT NULL,
                    ""ResolvedByAdminId"" TEXT NULL,
                    ""AdminAwardedRefund"" TEXT NULL,
                    ""AdminDecisionNote"" TEXT NULL,
                    ""ResolvedAt"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsDeleted"" INTEGER NOT NULL DEFAULT 0
                );
            ");
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Users"" ADD COLUMN ""IsEmailVerified"" INTEGER NOT NULL DEFAULT 1;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Users"" ADD COLUMN ""EmailVerifiedAt"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""VerificationCode"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""DocumentHash"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""OwnerSignedIp"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""TenantSignedIp"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""OwnerSignedAt"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""TenantSignedAt"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""IsPoliceVerified"" INTEGER NOT NULL DEFAULT 0;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""PoliceVerifiedAt"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""PoliceVerificationExpiresAt"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""IsSignedByOwner"" INTEGER NOT NULL DEFAULT 1;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""RentalAgreements"" ADD COLUMN ""IsSignedByTenant"" INTEGER NOT NULL DEFAULT 0;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Bookings"" ADD COLUMN ""IsDepositPaid"" INTEGER NOT NULL DEFAULT 0;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Bookings"" ADD COLUMN ""DepositPaidAt"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Bookings"" ADD COLUMN ""DepositTransactionId"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""HouseHoldingNumber"" TEXT NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""FlatSizeSqFt"" INTEGER NULL;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""RoomCount"" INTEGER NOT NULL DEFAULT 1;"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""GasBill"" TEXT NOT NULL DEFAULT '0';"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""WaterBill"" TEXT NOT NULL DEFAULT '0';"); } catch { }
            try { await context.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""Properties"" ADD COLUMN ""TermsAndConditions"" TEXT NULL;"); } catch { }
        }
    }

    // Accounts and passwords that this file creates. Everyone who has seen the source code knows them.
    private static readonly (string Email, string Password)[] SampleAccounts =
    {
        ("admin@stayspace.com", "Admin@12345"),
        ("karim@stayspace.com", "Owner@12345"), ("hasan@stayspace.com", "Owner@12345"),
        ("shahi@diu.edu.bd", "Tenant@12345"), ("mahmud@diu.edu.bd", "Tenant@12345"), ("tanvir@diu.edu.bd", "Seeker@12345"),
        ("inspector.rafiq@dmp.gov.bd", "Police@12345"), ("officer.karimul@dmp.gov.bd", "Police@12345")
    };

    /// <summary>True for an address from the source code: nobody reads mail there.</summary>
    public static bool IsSampleEmail(string email) => SampleAccounts.Any(a => a.Email.Equals(email, StringComparison.OrdinalIgnoreCase));

    /// <summary>
    /// Makes sure the live site has its own administrator (Seed:AdminEmail and Seed:AdminPassword) and then switches off
    /// sample accounts that still use the password from the source code. Without a new administrator nothing is switched
    /// off, so nobody is locked out; a critical log line is written instead.
    /// </summary>
    public static async Task SecureStaffAccountsAsync(StaySpaceDbContext context, string? adminEmail, string? adminPassword, bool sampleData, ILogger logger)
    {
        if (sampleData) return;

        var email = adminEmail?.Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(email) && SampleAccounts.All(a => a.Email != email) && adminPassword?.Length >= 12)
        {
            var admin = await context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email);
            if (admin == null)
            {
                context.Users.Add(new ApplicationUser
                {
                    FullName = "Administrator", Email = email, PasswordHash = AuthService.HashPassword(adminPassword),
                    Role = UserRole.SuperAdmin, IsVerified = true, IsActive = true, IsEmailVerified = true, EmailVerifiedAt = DateTime.UtcNow
                });
                await context.SaveChangesAsync();
            }
            else if (admin.Role != UserRole.SuperAdmin)
            {
                logger.LogCritical("Seed:AdminEmail belongs to an ordinary account. Use an address that has no account yet.");
            }
        }

        var emails = SampleAccounts.Select(a => a.Email).ToList();
        var samples = await context.Users.Where(u => emails.Contains(u.Email) && u.IsActive && !u.IsDeleted).ToListAsync();
        var open = samples.Where(u => AuthService.VerifyPassword(SampleAccounts.First(a => a.Email == u.Email).Password, u.PasswordHash)).ToList();
        if (open.Count == 0) return;

        // An added administrator cannot sign in without the main one, so only a main one counts here.
        var hasOwnAdmin = await context.Users.AnyAsync(u => u.Role == UserRole.SuperAdmin && u.IsActive && !u.IsDeleted && !emails.Contains(u.Email)
            && !context.AdminMembers.Any(m => m.UserId == u.Id));
        if (!hasOwnAdmin)
        {
            logger.LogCritical("{Count} sample account(s) still use the password from the source code. Set Seed:AdminEmail and Seed:AdminPassword (12+ characters) to replace them.", open.Count);
            return;
        }
        foreach (var user in open)
        {
            user.IsActive = false;
            user.UpdatedAt = DateTime.UtcNow;
        }
        await context.SaveChangesAsync();
        logger.LogWarning("{Count} sample account(s) with a known password were switched off.", open.Count);
    }

    public static async Task SeedAsync(StaySpaceDbContext context, bool sampleData = true)
    {
        await LegacyTables.SetAsideAsync(context);
        await EnsurePhase1SchemaAsync(context);
        await CommunitySchema.EnsureAsync(context);

        // 0. Enable Row Level Security (RLS) on all public tables in PostgreSQL/Supabase
        if (context.Database.IsNpgsql())
        {
            try
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    DO $$
                    DECLARE
                        r RECORD;
                    BEGIN
                        FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
                            EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' ENABLE ROW LEVEL SECURITY;';
                        END LOOP;
                    END $$;
                ");
            }
            catch
            {
                // Ignore if not supported or permission denied
            }
        }

        // 1. Subscription Plans
        if (!await context.SubscriptionPlans.AnyAsync())
        {
            context.SubscriptionPlans.AddRange(
                new SubscriptionPlan { Name = "Personal Homeowner (Free Forever)", MaxProperties = 1, MaxRooms = 6, MonthlyPrice = 0, PlatformCommissionPct = 0.0m, IsActive = true },
                new SubscriptionPlan { Name = "Vacancy Boost + Trust Kit (Pay-Per-Vacancy)", MaxProperties = 1, MaxRooms = 12, MonthlyPrice = 299, PlatformCommissionPct = 0.0m, IsActive = true },
                new SubscriptionPlan { Name = "Shared Hostel Auto-Desk (20+ Beds Optional)", MaxProperties = 2, MaxRooms = 60, MonthlyPrice = 499, PlatformCommissionPct = 0.0m, IsActive = true }
            );
            await context.SaveChangesAsync();
        }

        // 2. Amenities
        if (!await context.Amenities.AnyAsync())
        {
            context.Amenities.AddRange(
                new Amenity { Name = "WiFi", Icon = "Wifi", Category = "Connectivity" },
                new Amenity { Name = "Generator", Icon = "Zap", Category = "Power" },
                new Amenity { Name = "AC", Icon = "Wind", Category = "Comfort" },
                new Amenity { Name = "Meal", Icon = "ChefHat", Category = "Food" },
                new Amenity { Name = "CCTV", Icon = "ShieldCheck", Category = "Security" },
                new Amenity { Name = "Lift", Icon = "DoorOpen", Category = "Facility" },
                new Amenity { Name = "Attached Bath", Icon = "Bath", Category = "Comfort" },
                new Amenity { Name = "Balcony", Icon = "Sun", Category = "Comfort" },
                new Amenity { Name = "Parking", Icon = "Car", Category = "Facility" },
                new Amenity { Name = "Daily Cleaning", Icon = "Sparkles", Category = "Service" }
            );
            await context.SaveChangesAsync();
        }

        if (!sampleData)
        {
            await BackfillCoordinatesAsync(context);
            return;
        }

        // 3. User Accounts (Admin, Owners, Tenants, Seekers)
        if (!await context.Users.AnyAsync())
        {
            var admin = new ApplicationUser
            {
                FullName = "Super Administrator",
                Email = "admin@stayspace.com",
                Phone = "01700-000001",
                PasswordHash = AuthService.HashPassword("Admin@12345"),
                Role = UserRole.SuperAdmin,
                IsVerified = true,
                IsActive = true
            };

            var owner1 = new ApplicationUser
            {
                FullName = "Karim Uddin",
                Email = "karim@stayspace.com",
                Phone = "01711-112233",
                PasswordHash = AuthService.HashPassword("Owner@12345"),
                Role = UserRole.Owner,
                IsVerified = true,
                IsActive = true,
                KycDocument = new OwnerKycDocument
                {
                    BusinessName = "Karim Accommodation & Mess",
                    NidNumber = "19882691234567890",
                    VerificationStatus = "Verified",
                    VerifiedAt = DateTime.UtcNow
                }
            };

            var owner2 = new ApplicationUser
            {
                FullName = "Hasan Mahmud",
                Email = "hasan@stayspace.com",
                Phone = "01811-223344",
                PasswordHash = AuthService.HashPassword("Owner@12345"),
                Role = UserRole.Owner,
                IsVerified = true,
                IsActive = true,
                KycDocument = new OwnerKycDocument
                {
                    BusinessName = "Hasan Urban Living",
                    NidNumber = "19842691234567891",
                    VerificationStatus = "Pending"
                }
            };

            var tenant1 = new ApplicationUser
            {
                FullName = "Shahidur Rahman Shahi",
                Email = "shahi@diu.edu.bd",
                Phone = "01933-445566",
                PasswordHash = AuthService.HashPassword("Tenant@12345"),
                Role = UserRole.Tenant,
                IsVerified = true,
                IsActive = true
            };

            var tenant2 = new ApplicationUser
            {
                FullName = "Mahmudul Hasan",
                Email = "mahmud@diu.edu.bd",
                Phone = "01712-345678",
                PasswordHash = AuthService.HashPassword("Tenant@12345"),
                Role = UserRole.Tenant,
                IsVerified = true,
                IsActive = true
            };

            var seeker = new ApplicationUser
            {
                FullName = "Tanvir Hossain",
                Email = "tanvir@diu.edu.bd",
                Phone = "01711-223344",
                PasswordHash = AuthService.HashPassword("Seeker@12345"),
                Role = UserRole.Seeker,
                IsVerified = true,
                IsActive = true
            };

            context.Users.AddRange(admin, owner1, owner2, tenant1, tenant2, seeker);
            await context.SaveChangesAsync();
        }

        // 4. Properties, Rooms, and Seats
        if (!await context.Properties.AnyAsync())
        {
            var owner1 = await context.Users.FirstAsync(u => u.Email == "karim@stayspace.com");
            var owner2 = await context.Users.FirstAsync(u => u.Email == "hasan@stayspace.com");
            var tenant1 = await context.Users.FirstAsync(u => u.Email == "shahi@diu.edu.bd");
            var tenant2 = await context.Users.FirstAsync(u => u.Email == "mahmud@diu.edu.bd");

            // Property 1: Dhanmondi Boys Hostel
            var prop1 = new Property
            {
                Owner = owner1,
                Title = "Dhanmondi Executive Boys Hostel & Mess",
                Description = "Well-maintained furnished rooms & single seats beside Dhanmondi Road 8, ideal for working professionals, trainees, and students. Includes 100Mbps fiber internet, IPS backup, meal service, and 24/7 CCTV.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "House 15, Road 8/A",
                Area = "Dhanmondi",
                City = "Dhaka",
                BaseRent = 6500,
                CoverImageUrl = "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };

            var r101 = new Room { Property = prop1, RoomNumber = "101", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 6000, MaxCapacity = 3 };
            var r101_seatA = new Seat { SeatLabel = "Bed A (Window)", SeatRent = 6500, Status = SeatStatus.Occupied, CurrentTenant = tenant2 };
            var r101_seatB = new Seat { SeatLabel = "Bed B (Middle)", SeatRent = 6000, Status = SeatStatus.Available };
            var r101_seatC = new Seat { SeatLabel = "Bed C (Door)", SeatRent = 6000, Status = SeatStatus.Available };
            r101.Seats.Add(r101_seatA);
            r101.Seats.Add(r101_seatB);
            r101.Seats.Add(r101_seatC);

            var r204 = new Room { Property = prop1, RoomNumber = "204", FloorNumber = 2, RentalTarget = RentalTarget.PerSeat, BaseRent = 6500, MaxCapacity = 4, AttachedBath = true, Balcony = true };
            var seatA = new Seat { SeatLabel = "Bed A", SeatRent = 6500, Status = SeatStatus.Occupied, CurrentTenant = tenant1 };
            var seatB = new Seat { SeatLabel = "Bed B", SeatRent = 6500, Status = SeatStatus.Occupied };
            var seatC = new Seat { SeatLabel = "Bed C", SeatRent = 6500, Status = SeatStatus.Available };
            var seatD = new Seat { SeatLabel = "Bed D", SeatRent = 6000, Status = SeatStatus.Maintenance };
            r204.Seats.Add(seatA);
            r204.Seats.Add(seatB);
            r204.Seats.Add(seatC);
            r204.Seats.Add(seatD);

            prop1.Rooms.Add(r101);
            prop1.Rooms.Add(r204);

            // Property 2: Bashundhara Girls Residence
            var prop2 = new Property
            {
                Owner = owner1,
                Title = "Bashundhara Ladies Residence & Suites",
                Description = "Secure women's residency in Bashundhara Block C for working women, executives, and students. 24/7 security guard, biometric access control, daily room cleaning, and high-speed WiFi.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Female,
                Address = "Plot 24, Block C, Bashundhara R/A",
                Area = "Bashundhara R/A",
                City = "Dhaka",
                BaseRent = 7200,
                CoverImageUrl = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var r301 = new Room { Property = prop2, RoomNumber = "301", FloorNumber = 3, RentalTarget = RentalTarget.PerSeat, BaseRent = 7200, MaxCapacity = 2, AttachedBath = true };
            r301.Seats.Add(new Seat { SeatLabel = "Seat 1 (Corner)", SeatRent = 7500, Status = SeatStatus.Available });
            r301.Seats.Add(new Seat { SeatLabel = "Seat 2 (Balcony side)", SeatRent = 7200, Status = SeatStatus.Available });
            prop2.Rooms.Add(r301);

            // Property 3: Mirpur Mess
            var prop3 = new Property
            {
                Owner = owner1,
                Title = "Mirpur-2 Executive Bachelor Mess",
                Description = "Affordable bachelor accommodation close to Mirpur-2 circle and Metro Rail station. Clean environment, generator backup, attached bathroom options.",
                PropertyType = PropertyType.Mess,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "House 8, Road 4, Block B",
                Area = "Mirpur",
                City = "Dhaka",
                BaseRent = 5200,
                CoverImageUrl = "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var r1A = new Room { Property = prop3, RoomNumber = "Room 1", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5200, MaxCapacity = 2 };
            r1A.Seats.Add(new Seat { SeatLabel = "Bed 1", SeatRent = 5200, Status = SeatStatus.Available });
            r1A.Seats.Add(new Seat { SeatLabel = "Bed 2", SeatRent = 5200, Status = SeatStatus.Available });
            prop3.Rooms.Add(r1A);

            // Property 4: Uttara Family Flat
            var prop4 = new Property
            {
                Owner = owner2,
                Title = "Uttara Sector 7 Premium 3-BHK Flat",
                Description = "Spacious 1650 sqft family apartment with lift, dedicated car parking, standby generator, and 24/7 security guard. Walking distance to Sector 7 park and market.",
                PropertyType = PropertyType.Apartment,
                RentalTarget = RentalTarget.WholeFlat,
                GenderTarget = GenderTarget.Family,
                Address = "House 42, Road 18, Sector 7",
                Area = "Uttara",
                City = "Dhaka",
                BaseRent = 38000,
                CoverImageUrl = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rFlat = new Room { Property = prop4, RoomNumber = "Flat 4A", FloorNumber = 4, RentalTarget = RentalTarget.WholeFlat, BaseRent = 38000, MaxCapacity = 6 };
            rFlat.Seats.Add(new Seat { SeatLabel = "Entire Unit", SeatRent = 38000, Status = SeatStatus.Available });
            prop4.Rooms.Add(rFlat);

            context.Properties.AddRange(prop1, prop2, prop3, prop4);
            await context.SaveChangesAsync();
        }

        // 4b. Nationwide Expansion Properties (Savar/DIU, Rajshahi/RU, Chattogram/CU, Sylhet/SUST)
        if (!await context.Properties.AnyAsync(p => p.City == "Rajshahi"))
        {
            var owner1 = await context.Users.FirstAsync(u => u.Email == "karim@stayspace.com");
            var owner2 = await context.Users.FirstAsync(u => u.Email == "hasan@stayspace.com");

            // Property 5: Savar / Ashulia
            var prop5 = new Property
            {
                Owner = owner1,
                Title = "Ashulia Savar Executive Residency",
                Description = "Modern furnished shared and single rooms in Dattapara, Ashulia with easy access to Savar commercial hubs and educational zones. Includes high-speed Wi-Fi, meal plan options, and power backup.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "Dattapara Main Road, Ashulia",
                Area = "Ashulia / Savar",
                City = "Savar",
                BaseRent = 5500,
                CoverImageUrl = "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rDiu1 = new Room { Property = prop5, RoomNumber = "Room 101", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5500, MaxCapacity = 3 };
            rDiu1.Seats.Add(new Seat { SeatLabel = "Bed A (Window)", SeatRent = 5500, Status = SeatStatus.Available });
            rDiu1.Seats.Add(new Seat { SeatLabel = "Bed B", SeatRent = 5500, Status = SeatStatus.Available });
            rDiu1.Seats.Add(new Seat { SeatLabel = "Bed C", SeatRent = 5500, Status = SeatStatus.Available });
            prop5.Rooms.Add(rDiu1);

            // Property 6: Rajshahi (Binodpur / City Corridor)
            var prop6 = new Property
            {
                Owner = owner2,
                Title = "Rajshahi Green Valley Residency & Mess",
                Description = "Located on Binodpur Bazar Road with direct transit across Rajshahi city. Ideal for working professionals, trainees, and students seeking high-speed broadband and clean dining.",
                PropertyType = PropertyType.Mess,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "Plot 12, Binodpur Bazar Road",
                Area = "Binodpur",
                City = "Rajshahi",
                BaseRent = 4200,
                CoverImageUrl = "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rRu1 = new Room { Property = prop6, RoomNumber = "Unit 201", FloorNumber = 2, RentalTarget = RentalTarget.PerSeat, BaseRent = 4200, MaxCapacity = 2 };
            rRu1.Seats.Add(new Seat { SeatLabel = "Bed 1", SeatRent = 4200, Status = SeatStatus.Available });
            rRu1.Seats.Add(new Seat { SeatLabel = "Bed 2", SeatRent = 4200, Status = SeatStatus.Available });
            prop6.Rooms.Add(rRu1);

            // Property 7: Chattogram (2 No Gate / GEC)
            var prop7 = new Property
            {
                Owner = owner1,
                Title = "Chattogram GEC Heights Shared & Single Living",
                Description = "Prime location beside GEC circle and Nasirabad. Direct transit connectivity to Agrabad commercial hub, medical center, and major neighborhoods.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "House 18, Road 2, Nasirabad",
                Area = "2 No Gate / GEC",
                City = "Chattogram",
                BaseRent = 5800,
                CoverImageUrl = "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rCtg1 = new Room { Property = prop7, RoomNumber = "Room 302", FloorNumber = 3, RentalTarget = RentalTarget.PerSeat, BaseRent = 5800, MaxCapacity = 2 };
            rCtg1.Seats.Add(new Seat { SeatLabel = "Seat A", SeatRent = 5800, Status = SeatStatus.Available });
            rCtg1.Seats.Add(new Seat { SeatLabel = "Seat B", SeatRent = 5800, Status = SeatStatus.Available });
            prop7.Rooms.Add(rCtg1);

            // Property 8: Sylhet (Akhalia)
            var prop8 = new Property
            {
                Owner = owner2,
                Title = "Sylhet Surma Valley Ladies Residency",
                Description = "Peaceful furnished residence on Akhalia Ghat Road, Sylhet, ideal for working professionals and residents. 24/7 generator backup, high-speed WiFi, attached bathroom.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Female,
                Address = "Akhalia Ghat Road",
                Area = "Akhalia",
                City = "Sylhet",
                BaseRent = 5000,
                CoverImageUrl = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rSyl1 = new Room { Property = prop8, RoomNumber = "Room 105", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5000, MaxCapacity = 2 };
            rSyl1.Seats.Add(new Seat { SeatLabel = "Bed 1", SeatRent = 5000, Status = SeatStatus.Available });
            rSyl1.Seats.Add(new Seat { SeatLabel = "Bed 2", SeatRent = 5000, Status = SeatStatus.Available });
            prop8.Rooms.Add(rSyl1);

            context.Properties.AddRange(prop5, prop6, prop7, prop8);
            await context.SaveChangesAsync();
        }

        // 5. Active Bookings, Digital Rental Agreements, Invoices & Complaints
        if (!await context.Bookings.AnyAsync())
        {
            var tenant1 = await context.Users.FirstAsync(u => u.Email == "shahi@diu.edu.bd");
            var tenant2 = await context.Users.FirstAsync(u => u.Email == "mahmud@diu.edu.bd");
            var seeker = await context.Users.FirstAsync(u => u.Email == "tanvir@diu.edu.bd");
            var owner1 = await context.Users.FirstAsync(u => u.Email == "karim@stayspace.com");

            var prop1 = await context.Properties
                .Include(p => p.Rooms).ThenInclude(r => r.Seats)
                .FirstAsync(p => p.Title.Contains("Dhanmondi"));

            var r204 = prop1.Rooms.First(r => r.RoomNumber == "204");
            var seatA = r204.Seats.First(s => s.SeatLabel == "Bed A");

            var r101 = prop1.Rooms.First(r => r.RoomNumber == "101");
            var r101_seatA = r101.Seats.First(s => s.SeatLabel.Contains("Bed A"));
            var r101_seatC = r101.Seats.First(s => s.SeatLabel.Contains("Bed C"));

            // A) Active Tenancy 1: Shahidur Rahman Shahi (Tenant)
            var booking1 = new Booking
            {
                SeekerId = tenant1.Id,
                PropertyId = prop1.Id,
                RoomId = r204.Id,
                SeatId = seatA.Id,
                MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 1, 1), DateTimeKind.Utc),
                BookingFee = 2000,
                IsDepositPaid = true,
                DepositPaidAt = DateTime.SpecifyKind(new DateTime(2025, 12, 28), DateTimeKind.Utc),
                DepositTransactionId = "PAY-SEED2026A",
                MonthlyRent = 6500,
                Status = BookingStatus.CheckedIn,
                Notes = "NID verified applicant. Bed A allocated."
            };
            context.Bookings.Add(booking1);
            await context.SaveChangesAsync();

            var agreement1 = new RentalAgreement
            {
                BookingId = booking1.Id,
                TenantId = tenant1.Id,
                OwnerId = owner1.Id,
                AgreementNumber = "AGR-2026-0001",
                MonthlyRent = 6500,
                SecurityDeposit = 10000,
                StartDate = DateTime.SpecifyKind(new DateTime(2026, 1, 1), DateTimeKind.Utc),
                EndDate = DateTime.SpecifyKind(new DateTime(2026, 12, 31), DateTimeKind.Utc),
                IsSignedByOwner = true,
                IsSignedByTenant = true,
                IsSigned = true,
                SignedAt = DateTime.SpecifyKind(new DateTime(2025, 12, 28), DateTimeKind.Utc),
                TermsAndConditions = "1. Rent payable by the 5th of each calendar month. 2. 30 days prior move-out notice required. 3. Security deposit of 10,000 BDT refundable upon clearance."
            };
            context.RentalAgreements.Add(agreement1);

            // Shahi Invoices
            var now = DateTime.UtcNow;
            var invCurrent = new Invoice
            {
                TenantId = tenant1.Id,
                PropertyId = prop1.Id,
                Month = now.Month,
                Year = now.Year,
                RentAmount = 6000,
                UtilityAmount = 500,
                PreviousDue = 0,
                TotalAmount = 6500,
                Status = InvoiceStatus.Pending,
                DueDate = DateTime.SpecifyKind(new DateTime(now.Year, now.Month, 10), DateTimeKind.Utc)
            };

            var prevMonth = now.AddMonths(-1);
            var invPast = new Invoice
            {
                TenantId = tenant1.Id,
                PropertyId = prop1.Id,
                Month = prevMonth.Month,
                Year = prevMonth.Year,
                RentAmount = 6000,
                UtilityAmount = 500,
                PreviousDue = 0,
                TotalAmount = 6500,
                Status = InvoiceStatus.Paid,
                DueDate = DateTime.SpecifyKind(new DateTime(prevMonth.Year, prevMonth.Month, 10), DateTimeKind.Utc),
                PaidAt = DateTime.SpecifyKind(new DateTime(prevMonth.Year, prevMonth.Month, 3), DateTimeKind.Utc),
                PaymentMethod = PaymentMethod.DigitalPayment
            };
            context.Invoices.AddRange(invCurrent, invPast);

            // Shahi Maintenance Complaint
            var complaint1 = new Complaint
            {
                TenantId = tenant1.Id,
                PropertyId = prop1.Id,
                Category = "Plumbing",
                Title = "Bathroom tap leaking continuously",
                Description = "The cold water tap in Room 204 bathroom has been leaking for 3 days and needs gasket replacement.",
                Status = ComplaintStatus.InProgress
            };
            context.Complaints.Add(complaint1);

            // B) Active Tenancy 2: Mahmudul Hasan
            var booking2 = new Booking
            {
                SeekerId = tenant2.Id,
                PropertyId = prop1.Id,
                RoomId = r101.Id,
                SeatId = r101_seatA.Id,
                MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 2, 1), DateTimeKind.Utc),
                BookingFee = 2000,
                MonthlyRent = 6500,
                Status = BookingStatus.CheckedIn,
                Notes = "Bed 101-A window seat allocated."
            };
            context.Bookings.Add(booking2);

            var complaint2 = new Complaint
            {
                TenantId = tenant2.Id,
                PropertyId = prop1.Id,
                Category = "Internet",
                Title = "Common WiFi router restart needed",
                Description = "The second floor repeater is dropping signal intermittently during evening study hours.",
                Status = ComplaintStatus.Pending
            };
            context.Complaints.Add(complaint2);

            // C) Incoming Booking Application: Seeker Tanvir Hossain (Pending Review for Karim)
            var bookingPending = new Booking
            {
                SeekerId = seeker.Id,
                PropertyId = prop1.Id,
                RoomId = r101.Id,
                SeatId = r101_seatC.Id,
                MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 12, 1), DateTimeKind.Utc),
                BookingFee = 2000,
                MonthlyRent = 6000,
                Status = BookingStatus.Pending,
                Notes = "Software developer looking for immediate move-in from next month."
            };
            context.Bookings.Add(bookingPending);

            await context.SaveChangesAsync();
        }

        // 6. Seed baseline immutable AuditLogs if none exist yet
        if (!await context.AuditLogs.AnyAsync())
        {
            var admin = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Role == UserRole.SuperAdmin);
            context.AuditLogs.AddRange(
                new AuditLog
                {
                    ActorId = admin?.Id,
                    ActorEmail = admin?.Email ?? "admin@stayspace.com",
                    Action = "SYSTEM_INITIALIZED",
                    TargetType = "Platform",
                    TargetId = "stayspace-v2",
                    Details = "Initialized StaySpace platform plans, baseline amenities, verified demo accounts, and nationwide listings."
                },
                new AuditLog
                {
                    ActorId = admin?.Id,
                    ActorEmail = admin?.Email ?? "admin@stayspace.com",
                    Action = "KYC_VERIFIED",
                    TargetType = "Owner",
                    TargetId = "karim@stayspace.com",
                    Details = "Verified KYC identity for Karim Uddin (Karim Hostel & Properties)."
                }
            );
            await context.SaveChangesAsync();
        }

        // 7. Seed sample Marketplace Advertisements, Boosts & Ad Payments if none exist yet
        if (!await context.Advertisements.AnyAsync())
        {
            var props = await context.Properties
                .Where(p => !p.IsDeleted && p.IsApproved && p.IsActive)
                .OrderBy(p => p.CreatedAt)
                .Take(3)
                .ToListAsync();

            if (props.Count > 0)
            {
                var now = DateTime.UtcNow;
                var first = props[0];
                var boostEnd = now.AddDays(14);

                var ad1 = new Advertisement
                {
                    PropertyId = first.Id,
                    OwnerId = first.OwnerId,
                    Title = $"{first.Title} — Featured Availability",
                    Description = "Verified residence with instant reservation, WiFi, generator backup, and transparent utility billing.",
                    MonthlyRent = first.BaseRent,
                    GasBill = first.GasBill > 0 ? first.GasBill : 500,
                    WaterBill = first.WaterBill > 0 ? first.WaterBill : 300,
                    SecurityDeposit = first.BaseRent,
                    TermsAndConditions = "1 month advance deposit required. Rent due by 5th of each month.",
                    DurationDays = 30,
                    PackageFee = 450,
                    StartDate = now.AddDays(-5),
                    EndDate = now.AddDays(25),
                    Status = "Active",
                    IsApprovedByAdmin = true,
                    IsBoosted = true,
                    BoostExpiresAt = boostEnd,
                    BoostPriority = 20
                };
                context.Advertisements.Add(ad1);

                var boost1 = new AdvertisementBoost
                {
                    AdvertisementId = ad1.Id,
                    OwnerId = first.OwnerId,
                    BoostPlanName = "Featured Banner",
                    BoostDays = 14,
                    PriorityScore = 20,
                    TotalCost = 899,
                    StartDate = now.AddDays(-2),
                    EndDate = boostEnd,
                    IsPaid = true,
                    IsActive = true
                };
                context.AdvertisementBoosts.Add(boost1);

                context.AdvertisementPayments.Add(new AdvertisementPayment
                {
                    AdvertisementId = ad1.Id,
                    AdvertisementBoostId = boost1.Id,
                    PayerId = first.OwnerId,
                    PaymentType = "AdBoost",
                    Amount = 899,
                    PaymentMethod = PaymentMethod.DigitalPayment,
                    TransactionId = "PAY-SEED-ADBST-001",
                    ReceiptNumber = "RCP-AD-SEED-001",
                    PaidAt = now.AddDays(-2)
                });

                if (props.Count > 1)
                {
                    var second = props[1];
                    context.Advertisements.Add(new Advertisement
                    {
                        PropertyId = second.Id,
                        OwnerId = second.OwnerId,
                        Title = $"{second.Title} — Immediate Move-In",
                        Description = "Clean ready-to-move rooms and flats with digital rental agreement and digital rent payments.",
                        MonthlyRent = second.BaseRent,
                        GasBill = second.GasBill > 0 ? second.GasBill : 400,
                        WaterBill = second.WaterBill > 0 ? second.WaterBill : 250,
                        SecurityDeposit = second.BaseRent,
                        TermsAndConditions = "Minimum 3 months stay commitment. Visitors allowed until 9 PM.",
                        DurationDays = 30,
                        PackageFee = 450,
                        StartDate = now.AddDays(-3),
                        EndDate = now.AddDays(27),
                        Status = "Active",
                        IsApprovedByAdmin = true
                    });
                }

                if (props.Count > 2)
                {
                    var third = props[2];
                    context.Advertisements.Add(new Advertisement
                    {
                        PropertyId = third.Id,
                        OwnerId = third.OwnerId,
                        Title = $"{third.Title} — New Promotion",
                        Description = "Newly upgraded furnished rooms & units open for monthly booking.",
                        MonthlyRent = third.BaseRent,
                        GasBill = 450,
                        WaterBill = 250,
                        SecurityDeposit = third.BaseRent,
                        TermsAndConditions = "Digital NID verification required at move-in.",
                        DurationDays = 30,
                        PackageFee = 450,
                        StartDate = now,
                        EndDate = now.AddDays(30),
                        Status = "PendingModeration",
                        IsApprovedByAdmin = false
                    });
                }

                await context.SaveChangesAsync();
            }
        }

        // 8. Seed Phase 4 Police Officers, Tenant NID Profiles & Occupancy History (including Previous Tenants)
        if (!await context.Users.AnyAsync(u => u.Role == UserRole.Police))
        {
            var now = DateTime.UtcNow;
            var policeVerified = new ApplicationUser
            {
                FullName = "Inspector Rafiqul Islam",
                Email = "inspector.rafiq@dmp.gov.bd",
                Phone = "01713-004412",
                PasswordHash = AuthService.HashPassword("Police@12345"),
                Role = UserRole.Police,
                IsVerified = true,
                IsActive = true,
                PoliceProfile = new PoliceOfficerProfile
                {
                    BadgeNumber = "DMP-SI-4412",
                    Rank = "Sub-Inspector",
                    ThanaName = "Dhanmondi Model Thana",
                    District = "Dhaka",
                    VerificationStatus = "Verified",
                    VerifiedAt = now,
                    AdminNote = "Pre-verified DMP Thana Duty Officer (Synthetic Demo)"
                }
            };

            var policePending = new ApplicationUser
            {
                FullName = "Officer Karimul Haque",
                Email = "officer.karimul@dmp.gov.bd",
                Phone = "01814-007821",
                PasswordHash = AuthService.HashPassword("Police@12345"),
                Role = UserRole.Police,
                IsVerified = false,
                IsActive = true,
                PoliceProfile = new PoliceOfficerProfile
                {
                    BadgeNumber = "DMP-ASI-7821",
                    Rank = "Assistant Sub-Inspector",
                    ThanaName = "Savar Model Thana",
                    District = "Dhaka",
                    VerificationStatus = "Pending"
                }
            };

            context.Users.AddRange(policeVerified, policePending);
            await context.SaveChangesAsync();
        }

        if (!await context.TenantProfiles.AnyAsync())
        {
            var shahi = await context.Users.FirstOrDefaultAsync(u => u.Email == "shahi@diu.edu.bd");
            var mahmud = await context.Users.FirstOrDefaultAsync(u => u.Email == "mahmud@diu.edu.bd");
            var now = DateTime.UtcNow;

            if (shahi != null)
            {
                context.TenantProfiles.Add(new TenantProfile
                {
                    UserId = shahi.Id,
                    NidNumber = "19992691234001122",
                    FatherOrMotherName = "Md. Abdur Rahman",
                    PermanentAddress = "House 12, Charpara, Mymensingh Sadar, Mymensingh",
                    EmergencyContactName = "Md. Abdur Rahman",
                    EmergencyContactPhone = "01711-998800",
                    OccupationOrInstitution = "Software Engineer, Dhaka Tech Hub",
                    VerificationStatus = "Verified",
                    VerifiedAt = now
                });

                context.TenantDocuments.AddRange(
                    new TenantDocument
                    {
                        UserId = shahi.Id,
                        DocumentType = "NID_Front",
                        FileUrl = "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&q=60",
                        DocumentNumber = "19992691234001122",
                        VerificationStatus = "Verified"
                    },
                    new TenantDocument
                    {
                        UserId = shahi.Id,
                        DocumentType = "StudentID",
                        FileUrl = "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?w=600&q=60",
                        DocumentNumber = "DIU-CSE-221",
                        VerificationStatus = "Verified"
                    }
                );
            }

            if (mahmud != null)
            {
                context.TenantProfiles.Add(new TenantProfile
                {
                    UserId = mahmud.Id,
                    NidNumber = "20002691234002233",
                    FatherOrMotherName = "Kamrul Hasan",
                    PermanentAddress = "Road 4, Block B, Mirpur 10, Dhaka",
                    EmergencyContactName = "Kamrun Nahar",
                    EmergencyContactPhone = "01819-554433",
                    OccupationOrInstitution = "Operations Analyst, Dhanmondi",
                    VerificationStatus = "Pending"
                });
            }

            await context.SaveChangesAsync();
        }

        if (!await context.TenantOccupancyHistories.AnyAsync())
        {
            var prop1 = await context.Properties
                .Include(p => p.Rooms)
                    .ThenInclude(r => r.Seats)
                .OrderBy(p => p.CreatedAt)
                .FirstOrDefaultAsync(p => !p.IsDeleted);

            if (prop1 != null)
            {
                var shahi = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == "shahi@diu.edu.bd");
                var mahmud = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == "mahmud@diu.edu.bd");

                if (shahi != null)
                {
                    context.TenantOccupancyHistories.Add(new TenantOccupancyHistory
                    {
                        PropertyId = prop1.Id,
                        RoomNumber = "204",
                        SeatLabel = "Bed A",
                        TenantUserId = shahi.Id,
                        TenantFullName = shahi.FullName,
                        TenantPhone = shahi.Phone,
                        TenantEmail = shahi.Email,
                        TenantNidNumber = "19992691234001122",
                        PermanentAddress = "House 12, Charpara, Mymensingh Sadar, Mymensingh",
                        EmergencyContactPhone = "01711-998800",
                        MonthlyRent = 6500,
                        MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 1, 1), DateTimeKind.Utc),
                        Status = "Active",
                        Notes = "Verified resident under Agreement AGR-2026-0001"
                    });
                }

                if (mahmud != null)
                {
                    context.TenantOccupancyHistories.Add(new TenantOccupancyHistory
                    {
                        PropertyId = prop1.Id,
                        RoomNumber = "101",
                        SeatLabel = "Bed A (Window)",
                        TenantUserId = mahmud.Id,
                        TenantFullName = mahmud.FullName,
                        TenantPhone = mahmud.Phone,
                        TenantEmail = mahmud.Email,
                        TenantNidNumber = "20002691234002233",
                        PermanentAddress = "Road 4, Block B, Mirpur 10, Dhaka",
                        EmergencyContactPhone = "01819-554433",
                        MonthlyRent = 6500,
                        MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 2, 1), DateTimeKind.Utc),
                        Status = "Active",
                        Notes = "Room 101 window seat occupant"
                    });
                }

                // Synthetic previous tenant history for SRS FR-11 / FR-12 audit demonstration
                context.TenantOccupancyHistories.Add(new TenantOccupancyHistory
                {
                    PropertyId = prop1.Id,
                    RoomNumber = "101",
                    SeatLabel = "Bed B (Middle)",
                    TenantFullName = "Arifuzzaman Khan (Demo History)",
                    TenantPhone = "01688-112299",
                    TenantEmail = "arif.former@example.com",
                    TenantNidNumber = "19982695544332211",
                    PermanentAddress = "Station Road, Bogura Sadar, Bogura",
                    EmergencyContactPhone = "01755-667788",
                    MonthlyRent = 6000,
                    MoveInDate = DateTime.SpecifyKind(new DateTime(2025, 1, 15), DateTimeKind.Utc),
                    MoveOutDate = DateTime.SpecifyKind(new DateTime(2025, 12, 20), DateTimeKind.Utc),
                    Status = "CheckedOut",
                    Notes = "Completed 2025 academic residency and moved out cleanly after deposit clearance."
                });

                await context.SaveChangesAsync();
            }
        }

        // 9. Backfill Coordinates for Nearby GPS Search & Seed Phase 5 Reviews/Favorites/Alerts
        await BackfillCoordinatesAsync(context);

        if (!await context.PropertyReviews.AnyAsync())
        {
            var shahi = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == "shahi@diu.edu.bd");
            var seeker = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == "tanvir@diu.edu.bd");
            var firstProp = await context.Properties.AsNoTracking().OrderBy(p => p.CreatedAt).FirstOrDefaultAsync(p => !p.IsDeleted);

            if (shahi != null && firstProp != null)
            {
                context.PropertyReviews.Add(new PropertyReview
                {
                    PropertyId = firstProp.Id,
                    ReviewerId = shahi.Id,
                    Rating = 5,
                    Comment = "Clean rooms, reliable IPS backup, and transparent monthly digital billing.",
                    IsVerifiedTenant = true
                });
                context.Notifications.Add(new Notification
                {
                    UserId = shahi.Id,
                    Title = "Verified Tenant Status Active",
                    Message = "Your NID verification and digital rental agreement are active.",
                    Category = "System",
                    TargetUrl = "/portal/tenant/profile",
                    IsRead = false
                });
            }

            if (seeker != null && firstProp != null)
            {
                context.Favorites.Add(new Favorite
                {
                    UserId = seeker.Id,
                    PropertyId = firstProp.Id
                });
                context.SavedSearches.Add(new SavedSearch
                {
                    UserId = seeker.Id,
                    Label = "Dhanmondi Verified Homes <= 8,000 BDT",
                    City = "Dhaka",
                    Area = "Dhanmondi",
                    MaxRent = 8000,
                    Latitude = 23.7465,
                    Longitude = 90.3760,
                    RadiusKm = 12
                });
                context.Notifications.Add(new Notification
                {
                    UserId = seeker.Id,
                    Title = $"Nearby Alert: {firstProp.Title}",
                    Message = $"Found matching accommodation in {firstProp.Area}, {firstProp.City} starting from ৳{firstProp.BaseRent:N0}/mo.",
                    Category = "NearbyAlert",
                    TargetUrl = $"/property/{firstProp.Id}",
                    IsRead = false
                });
            }

            await context.SaveChangesAsync();
        }
    }
}
