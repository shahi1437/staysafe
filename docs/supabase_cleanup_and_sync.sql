-- ============================================================================
-- StaySpace PostgreSQL (Supabase) Cleanup & Sync Script
-- Safe & Idempotent: Updates existing seeded data to universal BD copy,
-- zero-commission plans, and neutral digital payment metadata WITHOUT dropping
-- active tables or breaking existing user accounts/transactions.
--
-- Schema Note:
--   No tables need to be dropped or added for recent codebase updates.
--   All tables defined in StaySpaceDbContext (including Properties, Bookings,
--   Payments, SubscriptionPlans, PoliceAccessRequests, PoliceAccessLogs, etc.)
--   remain actively mapped by EF Core. EnsurePhase1SchemaAsync() also creates
--   any missing tables/columns automatically on backend startup.
-- ============================================================================

BEGIN;

-- 1. Sync SubscriptionPlans to Zero-Commission Bangladesh Service Tiers
UPDATE public."SubscriptionPlans"
SET
    "Name" = 'Personal Homeowner (Free Forever)',
    "MaxProperties" = 1,
    "MaxRooms" = 6,
    "MonthlyPrice" = 0,
    "PlatformCommissionPct" = 0.0,
    "UpdatedAt" = NOW()
WHERE "Name" IN ('Free Tier', 'Basic Listing');

UPDATE public."SubscriptionPlans"
SET
    "Name" = 'Vacancy Boost + Trust Kit (Pay-Per-Vacancy)',
    "MaxProperties" = 1,
    "MaxRooms" = 12,
    "MonthlyPrice" = 299,
    "PlatformCommissionPct" = 0.0,
    "UpdatedAt" = NOW()
WHERE "Name" IN ('Pro Landlord', 'Growth Landlord');

UPDATE public."SubscriptionPlans"
SET
    "Name" = 'Shared Hostel Auto-Desk (20+ Beds Optional)',
    "MaxProperties" = 2,
    "MaxRooms" = 60,
    "MonthlyPrice" = 499,
    "PlatformCommissionPct" = 0.0,
    "UpdatedAt" = NOW()
WHERE "Name" IN ('Enterprise SaaS', 'Portfolio & Complex');

-- 2. Replace Legacy bKash / Nagad / SSLCommerz Seeded Payment Labels -> DigitalPayment (enum = 7)
UPDATE public."Payments"
SET "PaymentMethod" = 7
WHERE "PaymentMethod" IN (2, 3, 5);

UPDATE public."Invoices"
SET "PaymentMethod" = 7
WHERE "PaymentMethod" IN (2, 3, 5);

UPDATE public."AdvertisementPayments"
SET
    "PaymentMethod" = 7,
    "TransactionId" = CASE WHEN "TransactionId" = 'BK-SEED-ADBST-001' THEN 'PAY-SEED-ADBST-001' ELSE "TransactionId" END
WHERE "PaymentMethod" IN (2, 3, 5) OR "TransactionId" = 'BK-SEED-ADBST-001';

UPDATE public."Bookings"
SET "DepositTransactionId" = 'PAY-SEED2026A'
WHERE "DepositTransactionId" = 'BKASH-SEED2026A';

-- 3. Update Seeded Property Titles & Descriptions (Universal Audience, No bKash/Student-Only Copy)
UPDATE public."Properties"
SET "Description" = 'Well-maintained furnished rooms & single seats beside Dhanmondi Road 8, ideal for working professionals, trainees, and students. Includes 100Mbps fiber internet, IPS backup, meal service, and 24/7 CCTV.'
WHERE "Title" = 'Dhanmondi Executive Boys Hostel & Mess';

UPDATE public."Properties"
SET
    "Title" = 'Bashundhara Ladies Residence & Suites',
    "Description" = 'Secure women''s residency in Bashundhara Block C for working women, executives, and students. 24/7 security guard, biometric access control, daily room cleaning, and high-speed WiFi.'
WHERE "Title" = 'Bashundhara Girls Academic Residence';

UPDATE public."Properties"
SET
    "Title" = 'Ashulia Savar Executive Residency',
    "Address" = 'Dattapara Main Road, Ashulia',
    "Description" = 'Modern furnished shared and single rooms in Dattapara, Ashulia with easy access to Savar commercial hubs and educational zones. Includes high-speed Wi-Fi, meal plan options, and power backup.'
WHERE "Title" = 'Daffodil Smart City Executive Boys Residency';

UPDATE public."Properties"
SET
    "Title" = 'Rajshahi Green Valley Residency & Mess',
    "Description" = 'Located on Binodpur Bazar Road with direct transit across Rajshahi city. Ideal for working professionals, trainees, and students seeking high-speed broadband and clean dining.'
WHERE "Title" = 'Rajshahi University Scholar Residency & Mess';

UPDATE public."Properties"
SET
    "Title" = 'Chattogram GEC Heights Shared & Single Living',
    "Description" = 'Prime location beside GEC circle and Nasirabad. Direct transit connectivity to Agrabad commercial hub, medical center, and major neighborhoods.'
WHERE "Title" = 'Chattogram Academic Heights Student Living';

UPDATE public."Properties"
SET
    "Title" = 'Sylhet Surma Valley Ladies Residency',
    "Description" = 'Peaceful furnished residence on Akhalia Ghat Road, Sylhet, ideal for working professionals and residents. 24/7 generator backup, high-speed WiFi, attached bathroom.'
WHERE "Title" = 'Sylhet Surma Valley Academic Hostel';

-- 4. Update Legacy Campus/bKash Seeded Ads, Boosts, Reviews, SavedSearches & Owner/Tenant Labels
UPDATE public."AdvertisementBoosts"
SET "BoostPlanName" = 'Local Spotlight'
WHERE "BoostPlanName" = 'Campus Spotlight';

UPDATE public."Advertisements"
SET "Description" = 'Verified residence with instant reservation, WiFi, generator backup, and transparent utility billing.'
WHERE "Description" LIKE '%student accommodation%';

UPDATE public."Advertisements"
SET "Description" = 'Clean ready-to-move rooms and flats with digital rental agreement and digital rent payments.'
WHERE "Description" LIKE '%campus-adjacent%' OR "Description" LIKE '%bKash%';

UPDATE public."PropertyReviews"
SET "Comment" = 'Clean rooms, reliable IPS backup, and transparent monthly digital billing.'
WHERE "Comment" LIKE '%bKash%' OR "Comment" LIKE '%during exams%';

UPDATE public."SavedSearches"
SET "Label" = 'Dhanmondi Verified Homes <= 8,000 BDT'
WHERE "Label" LIKE '%Student Hostels%';

UPDATE public."OwnerKycDocuments"
SET "BusinessName" = 'Hasan Urban Living'
WHERE "BusinessName" = 'Hasan Student Living';

UPDATE public."TenantProfiles"
SET "OccupationOrInstitution" = 'Software Engineer, Dhaka Tech Hub'
WHERE "OccupationOrInstitution" LIKE 'B.Sc. CSE, Daffodil%';

UPDATE public."TenantProfiles"
SET "OccupationOrInstitution" = 'Operations Analyst, Dhanmondi'
WHERE "OccupationOrInstitution" LIKE 'BBA, Daffodil%';

-- 5. Ensure Search Performance Index & RLS Remain Enabled on All Public Tables
CREATE INDEX IF NOT EXISTS "IX_Properties_Search_Perf"
    ON public."Properties" ("IsApproved", "IsActive", "IsDeleted", "City", "BaseRent");

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' ENABLE ROW LEVEL SECURITY;';
    END LOOP;
END $$;

COMMIT;

-- ============================================================================
-- Optional Audit Check (Run separately in SQL Editor to review any old
-- self-registered Police officers created before Police signup was restricted):
--
-- SELECT u."Id", u."FullName", u."Email", u."IsVerified", p."BadgeNumber", p."ThanaName", p."VerificationStatus"
-- FROM public."Users" u
-- LEFT JOIN public."PoliceOfficerProfiles" p ON p."UserId" = u."Id"
-- WHERE u."Role" = 5;
-- ============================================================================
