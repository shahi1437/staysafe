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
        @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_ImageFingerprints_ImageUrl"" ON ""ImageFingerprints"" (""ImageUrl"")"
    };

    private static readonly (string Table, string Column, string Type)[] NewColumns =
    {
        ("SafetyProfiles", "TrustedContact1Email", "{v150} NULL"),
        ("SafetyProfiles", "TrustedContact2Email", "{v150} NULL"),
        ("SosAlerts", "ContactsNotified", "integer NOT NULL DEFAULT 0")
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
