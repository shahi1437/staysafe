# StaySpace Database Initialization & Migration Policy

## Production Rules
1. **No Demo Seeding in Production:** `Program.cs` never calls `DatabaseSeeder.SeedDevelopmentDemoDataAsync` outside `Development` / `Testing`. Default demo accounts (`admin@stayspace.com`, `karim@stayspace.com`, etc.) are strictly isolated to Development/Test databases.
2. **Controlled Schema Changes:** `Database:AutoApplySchemaUpdates` defaults to `false` in `appsettings.json` (Production) and `true` in `appsettings.Development.json`.
3. **Reference Data Only:** `DatabaseSeeder.SeedReferenceDataAsync` seeds only non-sensitive lookup tables (`SubscriptionPlans`, `Amenities`) and never creates user credentials.
4. **Before Generating EF Migrations for Supabase:**
   - First verify connectivity to the target Supabase database with rotated credentials (`SELECT 1`).
   - Dump and compare the live Supabase `public` schema against `StaySpaceDbContext` before generating a baseline EF Core migration (`dotnet ef migrations add BaselineSchema`).
   - Apply verified migrations via `dotnet ef migrations script --idempotent` during a planned maintenance window after taking a Supabase backup. Never run destructive `DROP` statements against production.
