using Microsoft.EntityFrameworkCore;

namespace StaySpace.Infrastructure.Persistence.Seeders;

/// <summary>
/// Adds the community, visit, push and cache tables to a database that already exists.
/// Every statement only adds something that is missing; nothing is dropped or rewritten.
/// </summary>
public static class CommunitySchema
{
    private const string Common = @"""CreatedAt"" {ts} NOT NULL, ""UpdatedAt"" {ts} NULL, ""IsDeleted"" {bool} NOT NULL DEFAULT {false}";

    private static readonly string[] Statements =
    {
        $@"CREATE TABLE IF NOT EXISTS ""AdminMembers"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""AddedById"" {{uuid}} NOT NULL, ""LastApprovedAt"" {{ts}} NULL, {Common})",
        $@"CREATE TABLE IF NOT EXISTS ""SignInRecords"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NULL, ""Email"" {{v150}} NOT NULL, ""FullName"" {{v100}} NOT NULL, ""Role"" {{v20}} NOT NULL, ""Success"" {{bool}} NOT NULL, ""Device"" {{v60}} NOT NULL, ""Network"" {{v60}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_SignInRecords_CreatedAt"" ON ""SignInRecords"" (""CreatedAt"")",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_AdminMembers_UserId"" ON ""AdminMembers"" (""UserId"")",

        $@"CREATE TABLE IF NOT EXISTS ""RoommateProfiles"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""Gender"" {{v10}} NOT NULL,
            ""SleepSchedule"" integer NOT NULL, ""FoodHabit"" integer NOT NULL, ""Smokes"" {{bool}} NOT NULL,
            ""AcceptsSmoker"" {{bool}} NOT NULL, ""StudyHabit"" integer NOT NULL, ""Cleanliness"" integer NOT NULL,
            ""PreferredArea"" {{v120}} NOT NULL, ""MaxBudget"" {{money}} NULL, ""Bio"" {{v400}} NOT NULL,
            ""IsVisible"" {{bool}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_RoommateProfiles_UserId"" ON ""RoommateProfiles"" (""UserId"")",

        $@"CREATE TABLE IF NOT EXISTS ""RoommateRequests"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""FromUserId"" {{uuid}} NOT NULL, ""ToUserId"" {{uuid}} NOT NULL,
            ""Message"" {{v300}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_RoommateRequests_FromUserId_ToUserId"" ON ""RoommateRequests"" (""FromUserId"", ""ToUserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_RoommateRequests_ToUserId"" ON ""RoommateRequests"" (""ToUserId"")",

        $@"CREATE TABLE IF NOT EXISTS ""NeighborhoodQuestions"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""AuthorId"" {{uuid}} NOT NULL, ""Area"" {{v120}} NOT NULL,
            ""City"" {{v80}} NOT NULL, ""Body"" {{v500}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_NeighborhoodQuestions_CreatedAt"" ON ""NeighborhoodQuestions"" (""CreatedAt"")",

        $@"CREATE TABLE IF NOT EXISTS ""NeighborhoodAnswers"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""QuestionId"" {{uuid}} NOT NULL, ""AuthorId"" {{uuid}} NOT NULL,
            ""Body"" {{v1000}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_NeighborhoodAnswers_QuestionId"" ON ""NeighborhoodAnswers"" (""QuestionId"")",

        $@"CREATE TABLE IF NOT EXISTS ""VisitSlots"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""OwnerId"" {{uuid}} NOT NULL,
            ""StartsAt"" {{ts}} NOT NULL, ""DurationMinutes"" integer NOT NULL, ""Status"" {{v20}} NOT NULL,
            ""BookedByUserId"" {{uuid}} NULL, ""BookedAt"" {{ts}} NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_VisitSlots_PropertyId_StartsAt"" ON ""VisitSlots"" (""PropertyId"", ""StartsAt"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_VisitSlots_OwnerId"" ON ""VisitSlots"" (""OwnerId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_VisitSlots_BookedByUserId"" ON ""VisitSlots"" (""BookedByUserId"")",

        $@"CREATE TABLE IF NOT EXISTS ""PushSubscriptions"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""Endpoint"" {{v1000}} NOT NULL,
            ""P256dh"" {{v200}} NOT NULL, ""Auth"" {{v100}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_PushSubscriptions_Endpoint"" ON ""PushSubscriptions"" (""Endpoint"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_PushSubscriptions_UserId"" ON ""PushSubscriptions"" (""UserId"")",

        $@"CREATE TABLE IF NOT EXISTS ""GeoCacheEntries"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""CacheKey"" {{v200}} NOT NULL, ""Value"" {{v4000}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_GeoCacheEntries_CacheKey"" ON ""GeoCacheEntries"" (""CacheKey"")",

        $@"CREATE TABLE IF NOT EXISTS ""ImageFingerprints"" (
            ""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""ImageUrl"" {{v500}} NOT NULL, ""Hash"" bigint NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_ImageFingerprints_ImageUrl"" ON ""ImageFingerprints"" (""ImageUrl"")",

        $@"CREATE TABLE IF NOT EXISTS ""ManualPayments"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""InvoiceId"" {{uuid}} NOT NULL, ""TenantId"" {{uuid}} NOT NULL, ""OwnerId"" {{uuid}} NOT NULL, ""Channel"" {{v20}} NOT NULL, ""TrxId"" {{v40}} NOT NULL, ""SenderPhone"" {{v20}} NOT NULL, ""Amount"" {{money}} NOT NULL, ""Status"" {{v20}} NOT NULL, ""RejectReason"" {{v300}} NULL, ""DecidedAt"" {{ts}} NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_ManualPayments_InvoiceId"" ON ""ManualPayments"" (""InvoiceId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_ManualPayments_OwnerId_Status"" ON ""ManualPayments"" (""OwnerId"", ""Status"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_ManualPayments_TrxId"" ON ""ManualPayments"" (""TrxId"")",
        $@"CREATE TABLE IF NOT EXISTS ""ListingReports"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""ReporterId"" {{uuid}} NOT NULL, ""Reason"" {{v30}} NOT NULL, ""Details"" {{v500}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_ListingReports_PropertyId_ReporterId"" ON ""ListingReports"" (""PropertyId"", ""ReporterId"")",
        $@"CREATE TABLE IF NOT EXISTS ""TenancyInvites"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""HistoryId"" {{uuid}} NOT NULL, ""TenantUserId"" {{uuid}} NOT NULL, ""OwnerId"" {{uuid}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_TenancyInvites_TenantUserId_Status"" ON ""TenancyInvites"" (""TenantUserId"", ""Status"")",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_TenancyInvites_HistoryId"" ON ""TenancyInvites"" (""HistoryId"")",
        $@"CREATE TABLE IF NOT EXISTS ""Messes"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""Name"" {{v80}} NOT NULL, ""ManagerUserId"" {{uuid}} NOT NULL, ""JoinCode"" {{v12}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_Messes_JoinCode"" ON ""Messes"" (""JoinCode"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_Messes_ManagerUserId"" ON ""Messes"" (""ManagerUserId"")",
        $@"CREATE TABLE IF NOT EXISTS ""MessMembers"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""MessId"" {{uuid}} NOT NULL, ""UserId"" {{uuid}} NULL, ""Name"" {{v80}} NOT NULL, ""IsActive"" {{bool}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_MessMembers_MessId"" ON ""MessMembers"" (""MessId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_MessMembers_UserId"" ON ""MessMembers"" (""UserId"")",
        $@"CREATE TABLE IF NOT EXISTS ""MessMeals"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""MessId"" {{uuid}} NOT NULL, ""MemberId"" {{uuid}} NOT NULL, ""Day"" {{v10}} NOT NULL, ""Meals"" {{money}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_MessMeals_MemberId_Day"" ON ""MessMeals"" (""MemberId"", ""Day"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_MessMeals_MessId_Day"" ON ""MessMeals"" (""MessId"", ""Day"")",
        $@"CREATE TABLE IF NOT EXISTS ""MessEntries"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""MessId"" {{uuid}} NOT NULL, ""MemberId"" {{uuid}} NULL, ""Day"" {{v10}} NOT NULL, ""Kind"" {{v20}} NOT NULL, ""Amount"" {{money}} NOT NULL, ""Note"" {{v200}} NOT NULL, ""AddedByUserId"" {{uuid}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_MessEntries_MessId_Day"" ON ""MessEntries"" (""MessId"", ""Day"")",

        $@"CREATE TABLE IF NOT EXISTS ""HomeRequests"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""Area"" {{v120}} NOT NULL, ""City"" {{v80}} NOT NULL, ""Kind"" {{v10}} NOT NULL, ""ForWhom"" {{v10}} NOT NULL, ""MaxRent"" {{money}} NOT NULL, ""MoveInMonth"" {{v10}} NOT NULL, ""Note"" {{v300}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeRequests_UserId"" ON ""HomeRequests"" (""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeRequests_Status_CreatedAt"" ON ""HomeRequests"" (""Status"", ""CreatedAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""HomeOffers"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""RequestId"" {{uuid}} NOT NULL, ""OwnerId"" {{uuid}} NOT NULL, ""PropertyId"" {{uuid}} NOT NULL, ""Message"" {{v300}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_HomeOffers_RequestId_PropertyId"" ON ""HomeOffers"" (""RequestId"", ""PropertyId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeOffers_OwnerId"" ON ""HomeOffers"" (""OwnerId"")",
        $@"CREATE TABLE IF NOT EXISTS ""VacancyWaits"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""UserId"" {{uuid}} NOT NULL, ""NotifiedAt"" {{ts}} NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_VacancyWaits_PropertyId_UserId"" ON ""VacancyWaits"" (""PropertyId"", ""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_VacancyWaits_NotifiedAt"" ON ""VacancyWaits"" (""NotifiedAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""HouseRules"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""Bachelors"" {{v10}} NOT NULL, ""Guests"" {{v10}} NOT NULL, ""Cooking"" {{v10}} NOT NULL, ""Pets"" {{v10}} NOT NULL, ""Smoking"" {{v10}} NOT NULL, ""GateClosesAt"" {{v10}} NOT NULL, ""Note"" {{v300}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_HouseRules_PropertyId"" ON ""HouseRules"" (""PropertyId"")",
        $@"CREATE TABLE IF NOT EXISTS ""HomeLogEntries"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""AuthorId"" {{uuid}} NOT NULL, ""Day"" {{v10}} NOT NULL, ""Title"" {{v200}} NOT NULL, ""Cost"" {{money}} NOT NULL, ""PaidBy"" {{v10}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeLogEntries_PropertyId_Day"" ON ""HomeLogEntries"" (""PropertyId"", ""Day"")",
        $@"CREATE TABLE IF NOT EXISTS ""HomeNotices"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""AuthorId"" {{uuid}} NOT NULL, ""Title"" {{v120}} NOT NULL, ""Body"" {{v500}} NOT NULL, ""EndsAt"" {{ts}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeNotices_PropertyId_EndsAt"" ON ""HomeNotices"" (""PropertyId"", ""EndsAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""RentChanges"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""OldRent"" {{money}} NOT NULL, ""NewRent"" {{money}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_RentChanges_PropertyId"" ON ""RentChanges"" (""PropertyId"")",
        $@"CREATE TABLE IF NOT EXISTS ""FamilyLinks"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""Token"" {{v64}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_FamilyLinks_UserId"" ON ""FamilyLinks"" (""UserId"")",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_FamilyLinks_Token"" ON ""FamilyLinks"" (""Token"")",
        $@"CREATE TABLE IF NOT EXISTS ""MovePlans"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""MoveDate"" {{v10}} NOT NULL, ""DoneTasks"" {{v500}} NOT NULL, ""RemindedAtDays"" integer NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_MovePlans_UserId"" ON ""MovePlans"" (""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_MovePlans_MoveDate"" ON ""MovePlans"" (""MoveDate"")",
        $@"CREATE TABLE IF NOT EXISTS ""MovePosts"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""Kind"" {{v10}} NOT NULL, ""Title"" {{v120}} NOT NULL, ""Area"" {{v120}} NOT NULL, ""ToArea"" {{v120}} NOT NULL, ""Day"" {{v10}} NOT NULL, ""Price"" {{money}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_MovePosts_UserId"" ON ""MovePosts"" (""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_MovePosts_Status_CreatedAt"" ON ""MovePosts"" (""Status"", ""CreatedAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""MoveInterests"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PostId"" {{uuid}} NOT NULL, ""UserId"" {{uuid}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_MoveInterests_PostId_UserId"" ON ""MoveInterests"" (""PostId"", ""UserId"")",

        $@"CREATE TABLE IF NOT EXISTS ""HomeGroups"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""CreatorId"" {{uuid}} NOT NULL, ""Title"" {{v120}} NOT NULL, ""Area"" {{v120}} NOT NULL, ""City"" {{v80}} NOT NULL, ""ForWhom"" {{v10}} NOT NULL, ""Size"" integer NOT NULL, ""MaxShare"" {{money}} NOT NULL, ""MoveInMonth"" {{v10}} NOT NULL, ""PropertyId"" {{uuid}} NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeGroups_Status_CreatedAt"" ON ""HomeGroups"" (""Status"", ""CreatedAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""HomeGroupMembers"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""GroupId"" {{uuid}} NOT NULL, ""UserId"" {{uuid}} NOT NULL, ""AgreedPropertyId"" {{uuid}} NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_HomeGroupMembers_GroupId_UserId"" ON ""HomeGroupMembers"" (""GroupId"", ""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_HomeGroupMembers_UserId"" ON ""HomeGroupMembers"" (""UserId"")",
        $@"CREATE TABLE IF NOT EXISTS ""SeatSwaps"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""PropertyId"" {{uuid}} NOT NULL, ""WantArea"" {{v120}} NOT NULL, ""Note"" {{v300}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_SeatSwaps_UserId"" ON ""SeatSwaps"" (""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_SeatSwaps_Status_CreatedAt"" ON ""SeatSwaps"" (""Status"", ""CreatedAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""SeatSwapRequests"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""FromSwapId"" {{uuid}} NOT NULL, ""ToSwapId"" {{uuid}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_SeatSwapRequests_FromSwapId_ToSwapId"" ON ""SeatSwapRequests"" (""FromSwapId"", ""ToSwapId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_SeatSwapRequests_ToSwapId"" ON ""SeatSwapRequests"" (""ToSwapId"")",
        $@"CREATE TABLE IF NOT EXISTS ""VisitBuddyRequests"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""PropertyId"" {{uuid}} NOT NULL, ""Reward"" {{money}} NOT NULL, ""Note"" {{v300}} NOT NULL, ""BuddyId"" {{uuid}} NULL, ""VideoUrl"" {{v500}} NOT NULL, ""Report"" {{v1000}} NOT NULL, ""Status"" {{v20}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_VisitBuddyRequests_UserId"" ON ""VisitBuddyRequests"" (""UserId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_VisitBuddyRequests_BuddyId"" ON ""VisitBuddyRequests"" (""BuddyId"")",
        @"CREATE INDEX IF NOT EXISTS ""IX_VisitBuddyRequests_Status_CreatedAt"" ON ""VisitBuddyRequests"" (""Status"", ""CreatedAt"")",
        $@"CREATE TABLE IF NOT EXISTS ""TenantCards"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""UserId"" {{uuid}} NOT NULL, ""Token"" {{v64}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_TenantCards_UserId"" ON ""TenantCards"" (""UserId"")",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_TenantCards_Token"" ON ""TenantCards"" (""Token"")",
        $@"CREATE TABLE IF NOT EXISTS ""HomeRealities"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""UserId"" {{uuid}} NOT NULL, ""Water"" integer NOT NULL, ""Power"" integer NOT NULL, ""Rain"" integer NOT NULL, ""Quiet"" integer NOT NULL, ""Network"" integer NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_HomeRealities_PropertyId_UserId"" ON ""HomeRealities"" (""PropertyId"", ""UserId"")",
        $@"CREATE TABLE IF NOT EXISTS ""HandoverPhotos"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""TenantId"" {{uuid}} NOT NULL, ""AuthorId"" {{uuid}} NOT NULL, ""Stage"" {{v10}} NOT NULL, ""Room"" {{v80}} NOT NULL, ""Url"" {{v500}} NOT NULL, {Common})",
        @"CREATE INDEX IF NOT EXISTS ""IX_HandoverPhotos_PropertyId_TenantId"" ON ""HandoverPhotos"" (""PropertyId"", ""TenantId"")",
        $@"CREATE TABLE IF NOT EXISTS ""MeterReadings"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""PropertyId"" {{uuid}} NOT NULL, ""TenantId"" {{uuid}} NOT NULL, ""Month"" {{v10}} NOT NULL, ""Previous"" {{money}} NOT NULL, ""Current"" {{money}} NOT NULL, ""UnitPrice"" {{money}} NOT NULL, ""InvoiceId"" {{uuid}} NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_MeterReadings_PropertyId_TenantId_Month"" ON ""MeterReadings"" (""PropertyId"", ""TenantId"", ""Month"")",
        $@"CREATE TABLE IF NOT EXISTS ""MessDuties"" (""Id"" {{uuid}} NOT NULL PRIMARY KEY, ""MessId"" {{uuid}} NOT NULL, ""MemberId"" {{uuid}} NOT NULL, ""Day"" {{v10}} NOT NULL, {Common})",
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_MessDuties_MessId_Day"" ON ""MessDuties"" (""MessId"", ""Day"")"
    };

    private static readonly (string Table, string Column, string Type)[] NewColumns =
    {
        ("SafetyProfiles", "TrustedContact1Email", "{v150} NULL"),
        ("SafetyProfiles", "TrustedContact2Email", "{v150} NULL"),
        ("SosAlerts", "ContactsNotified", "integer NOT NULL DEFAULT 0"),
        ("Users", "TokenVersion", "integer NOT NULL DEFAULT 0"),
        ("Users", "TotpSecret", "{v64} NULL"),
        ("Properties", "LastConfirmedAt", "{ts} NULL"),
        ("Properties", "VideoUrl", "{v500} NULL"),
        ("ChatMessages", "AttachmentUrl", "{v500} NULL"),
        ("Messes", "MealCutoffHour", "integer NULL")
    };

    public static async Task EnsureAsync(StaySpaceDbContext context, CancellationToken ct = default)
    {
        var isPostgres = context.Database.IsNpgsql();
        foreach (var statement in Statements)
            await context.Database.ExecuteSqlRawAsync(ForProvider(statement, isPostgres), ct);

        foreach (var (table, column, type) in NewColumns)
        {
            if (!isPostgres && await SqliteColumnExistsAsync(context, table, column, ct))
                continue;

            var guard = isPostgres ? "IF NOT EXISTS " : string.Empty;
            await context.Database.ExecuteSqlRawAsync(
                ForProvider($@"ALTER TABLE ""{table}"" ADD COLUMN {guard}""{column}"" {type}", isPostgres), ct);
        }

        // One bill per tenant, home and month, also when two requests make it at the same moment.
        try
        {
            await context.Database.ExecuteSqlRawAsync(ForProvider(
                @"CREATE UNIQUE INDEX IF NOT EXISTS ""UX_Invoices_OnePerMonth"" ON ""Invoices"" (""TenantId"", ""PropertyId"", ""Year"", ""Month"") WHERE ""IsDeleted"" = {false}", isPostgres), ct);
        }
        catch (System.Data.Common.DbException)
        {
            // The database already holds double bills. The site works as before; see README for how to find them.
        }
    }

    private static async Task<bool> SqliteColumnExistsAsync(StaySpaceDbContext context, string table, string column, CancellationToken ct)
    {
        var found = await context.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM pragma_table_info({table}) WHERE name = {column}")
            .SingleAsync(ct);
        return found > 0;
    }

    private static string ForProvider(string sql, bool isPostgres)
    {
        sql = sql
            .Replace("{uuid}", isPostgres ? "uuid" : "TEXT")
            // "Without time zone" is what the EF model expects here; values are always stored as UTC.
            .Replace("{ts}", isPostgres ? "timestamp without time zone" : "TEXT")
            .Replace("{bool}", isPostgres ? "boolean" : "INTEGER")
            .Replace("{false}", isPostgres ? "false" : "0")
            .Replace("{money}", isPostgres ? "numeric(18,2)" : "TEXT");
        return System.Text.RegularExpressions.Regex.Replace(sql, @"\{v(\d+)\}",
            m => isPostgres ? $"character varying({m.Groups[1].Value})" : "TEXT");
    }
}
