using Microsoft.EntityFrameworkCore;

namespace StaySpace.Infrastructure.Persistence.Seeders;

/// <summary>
/// An earlier branch created tables on the live database with names this version also uses, but with other columns.
/// "CREATE TABLE IF NOT EXISTS" then skips them and every query on them fails. Such a table is renamed to
/// "..._legacy", with its rows, so that the right one can be created. A table that already fits is left alone.
/// </summary>
internal static class LegacyTables
{
    // Table, and a column that only this version's table has.
    private static readonly (string Table, string Column)[] Expected =
    {
        ("RoommateProfiles", "Gender"),
        ("SafetyCheckIns", "DestinationLabel")
    };

    public static async Task SetAsideAsync(StaySpaceDbContext context, CancellationToken ct = default)
    {
        if (!context.Database.IsNpgsql()) return;

        foreach (var (table, column) in Expected)
        {
            // One block, so it either happens completely or not at all. Index names are unique in the whole
            // schema, so they have to move out of the way together with the table.
            var sql = $@"
                DO $$
                DECLARE
                    i RECORD;
                BEGIN
                    IF to_regclass('public.""{table}""') IS NOT NULL
                       AND to_regclass('public.""{table}_legacy""') IS NULL
                       AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                                       WHERE table_schema = 'public' AND table_name = '{table}' AND column_name = '{column}') THEN
                        FOR i IN (SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = '{table}') LOOP
                            EXECUTE format('ALTER INDEX public.%I RENAME TO %I', i.indexname, left(i.indexname, 55) || '_legacy');
                        END LOOP;
                        ALTER TABLE public.""{table}"" RENAME TO ""{table}_legacy"";
                    END IF;
                END $$;";
            await context.Database.ExecuteSqlRawAsync(sql, ct);
        }
    }
}
