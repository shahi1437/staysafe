-- ============================================================================
-- StaySafe / StaySpace BD — Phase 2 Additive Migration:
-- Digital Rental Agreements (Versioning, PDF, QR Verification, Email OTP Signing)
-- & Property Police Verification
-- Strictly additive & idempotent — zero destructive changes.
-- ============================================================================

-- 1. Extend existing RentalAgreements table additively
ALTER TABLE public."RentalAgreements" ALTER COLUMN "BookingId" DROP NOT NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "PropertyId" uuid NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "OwnerResponsibilities" character varying(2000) NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "TenantResponsibilities" character varying(2000) NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "Status" character varying(32) NOT NULL DEFAULT 'Draft';
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "VersionNumber" integer NOT NULL DEFAULT 1;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "DocumentHash" character varying(128) NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "QrVerificationCode" character varying(64) NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "OwnerSignedAt" timestamp with time zone NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "OwnerSignedIp" character varying(64) NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "TenantSignedAt" timestamp with time zone NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "TenantSignedIp" character varying(64) NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "RevokedAt" timestamp with time zone NULL;
ALTER TABLE public."RentalAgreements" ADD COLUMN IF NOT EXISTS "RevocationReason" character varying(500) NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'FK_RentalAgreements_Properties_PropertyId'
          AND table_schema = 'public'
    ) THEN
        ALTER TABLE public."RentalAgreements"
            ADD CONSTRAINT "FK_RentalAgreements_Properties_PropertyId"
            FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE SET NULL;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "IX_RentalAgreements_QrVerificationCode"
    ON public."RentalAgreements" ("QrVerificationCode")
    WHERE "QrVerificationCode" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "IX_RentalAgreements_OwnerId_Status"
    ON public."RentalAgreements" ("OwnerId", "Status");

CREATE INDEX IF NOT EXISTS "IX_RentalAgreements_TenantId_Status"
    ON public."RentalAgreements" ("TenantId", "Status");

-- 2. Immutable AgreementVersions table
CREATE TABLE IF NOT EXISTS public."AgreementVersions" (
    "Id" uuid NOT NULL,
    "RentalAgreementId" uuid NOT NULL,
    "VersionNumber" integer NOT NULL DEFAULT 1,
    "MonthlyRent" numeric(18,2) NOT NULL,
    "SecurityDeposit" numeric(18,2) NOT NULL,
    "StartDate" timestamp with time zone NOT NULL,
    "EndDate" timestamp with time zone NOT NULL,
    "TermsAndConditions" text NULL,
    "OwnerResponsibilities" character varying(2000) NULL,
    "TenantResponsibilities" character varying(2000) NULL,
    "DocumentHash" character varying(128) NOT NULL,
    "ChangedByUserId" uuid NOT NULL,
    "ChangeSummary" character varying(300) NOT NULL DEFAULT 'Initial version',
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_AgreementVersions" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_AgreementVersions_RentalAgreements_RentalAgreementId"
        FOREIGN KEY ("RentalAgreementId") REFERENCES public."RentalAgreements" ("Id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "IX_AgreementVersions_RentalAgreementId_VersionNumber"
    ON public."AgreementVersions" ("RentalAgreementId", "VersionNumber");

-- 3. AgreementOtpChallenges table (SHA-256 OTP hashes only)
CREATE TABLE IF NOT EXISTS public."AgreementOtpChallenges" (
    "Id" uuid NOT NULL,
    "RentalAgreementId" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "SignerRole" character varying(20) NOT NULL,
    "DocumentVersionNumber" integer NOT NULL DEFAULT 1,
    "DocumentHash" character varying(128) NOT NULL,
    "OtpHash" character varying(128) NOT NULL,
    "ExpiresAt" timestamp with time zone NOT NULL,
    "AttemptCount" integer NOT NULL DEFAULT 0,
    "MaxAttempts" integer NOT NULL DEFAULT 5,
    "IsUsed" boolean NOT NULL DEFAULT false,
    "UsedAt" timestamp with time zone NULL,
    "DeliveryStatus" character varying(32) NOT NULL DEFAULT 'NotConfigured',
    "DeliveryDetail" character varying(300) NULL,
    "RequestedIp" character varying(64) NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_AgreementOtpChallenges" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_AgreementOtpChallenges_RentalAgreements_RentalAgreementId"
        FOREIGN KEY ("RentalAgreementId") REFERENCES public."RentalAgreements" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_AgreementOtpChallenges_Users_UserId"
        FOREIGN KEY ("UserId") REFERENCES public."Users" ("Id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "IX_AgreementOtpChallenges_Agreement_User_Created"
    ON public."AgreementOtpChallenges" ("RentalAgreementId", "UserId", "CreatedAt");

-- 4. PropertyPoliceVerifications table
CREATE TABLE IF NOT EXISTS public."PropertyPoliceVerifications" (
    "Id" uuid NOT NULL,
    "PropertyId" uuid NOT NULL,
    "SubmittedByOwnerId" uuid NOT NULL,
    "Status" character varying(32) NOT NULL DEFAULT 'PendingReview',
    "SubmissionNote" character varying(500) NULL,
    "PrivateDocumentUrl" character varying(500) NULL,
    "VerifiedByUserId" uuid NULL,
    "VerifiedByRole" character varying(32) NULL,
    "VerifiedAt" timestamp with time zone NULL,
    "ExpiresAt" timestamp with time zone NULL,
    "ReviewNote" character varying(500) NULL,
    "RevokedAt" timestamp with time zone NULL,
    "RevocationReason" character varying(500) NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_PropertyPoliceVerifications" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_PropertyPoliceVerifications_Properties_PropertyId"
        FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_PropertyPoliceVerifications_Users_SubmittedByOwnerId"
        FOREIGN KEY ("SubmittedByOwnerId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS "IX_PropertyPoliceVerifications_PropertyId"
    ON public."PropertyPoliceVerifications" ("PropertyId");

CREATE INDEX IF NOT EXISTS "IX_PropertyPoliceVerifications_Status_ExpiresAt"
    ON public."PropertyPoliceVerifications" ("Status", "ExpiresAt");

-- 5. Enable Row Level Security on all new tables
ALTER TABLE public."AgreementVersions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AgreementOtpChallenges" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PropertyPoliceVerifications" ENABLE ROW LEVEL SECURITY;
