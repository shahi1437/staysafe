-- ============================================================================
-- StaySafe / StaySpace BD — Additive Migration: Women & Solo Safety Mode
-- Safe to run multiple times (idempotent, zero destructive operations).
-- Target: Supabase PostgreSQL 15/17
-- ============================================================================

CREATE TABLE IF NOT EXISTS public."PropertySafetyProfiles" (
    "Id" uuid NOT NULL,
    "PropertyId" uuid NOT NULL,
    "HasCctv" boolean NOT NULL DEFAULT false,
    "Has24x7Guard" boolean NOT NULL DEFAULT false,
    "HasFemaleOnlyZone" boolean NOT NULL DEFAULT false,
    "HasSecureEntry" boolean NOT NULL DEFAULT false,
    "HasWellLitStreet" boolean NOT NULL DEFAULT false,
    "HasFemaleCaretaker" boolean NOT NULL DEFAULT false,
    "CurfewInfo" character varying(200) NULL,
    "SafetyNotes" character varying(500) NULL,
    "SafetyScore" integer NOT NULL DEFAULT 0,
    "VerificationStatus" character varying(30) NOT NULL DEFAULT 'Draft',
    "IsAdminVerified" boolean NOT NULL DEFAULT false,
    "VerifiedByAdminId" uuid NULL,
    "VerifiedAt" timestamp with time zone NULL,
    "AdminNote" character varying(500) NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_PropertySafetyProfiles" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_PropertySafetyProfiles_Properties_PropertyId"
        FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "IX_PropertySafetyProfiles_PropertyId"
    ON public."PropertySafetyProfiles" ("PropertyId");

CREATE INDEX IF NOT EXISTS "IX_PropertySafetyProfiles_IsAdminVerified_SafetyScore"
    ON public."PropertySafetyProfiles" ("IsAdminVerified", "SafetyScore");

CREATE TABLE IF NOT EXISTS public."EmergencyContacts" (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "FullName" character varying(120) NOT NULL,
    "Relationship" character varying(60) NOT NULL,
    "Phone" character varying(30) NOT NULL,
    "Email" character varying(150) NULL,
    "IsPrimary" boolean NOT NULL DEFAULT false,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_EmergencyContacts" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_EmergencyContacts_Users_UserId"
        FOREIGN KEY ("UserId") REFERENCES public."Users" ("Id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "IX_EmergencyContacts_UserId"
    ON public."EmergencyContacts" ("UserId");

CREATE TABLE IF NOT EXISTS public."SafetyCheckIns" (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "PropertyId" uuid NULL,
    "VisitTitle" character varying(160) NOT NULL,
    "ShareTokenHash" character varying(128) NOT NULL,
    "ShareLinkExpiresAt" timestamp with time zone NOT NULL,
    "IsShareRevoked" boolean NOT NULL DEFAULT false,
    "DurationMinutes" integer NOT NULL DEFAULT 60,
    "ExpectedCheckInAt" timestamp with time zone NOT NULL,
    "CheckedInAt" timestamp with time zone NULL,
    "Status" character varying(30) NOT NULL DEFAULT 'Active',
    "LocationConsentGranted" boolean NOT NULL DEFAULT false,
    "LastKnownLatitude" double precision NULL,
    "LastKnownLongitude" double precision NULL,
    "EscalatedAt" timestamp with time zone NULL,
    "SosTriggeredAt" timestamp with time zone NULL,
    "SosNote" character varying(500) NULL,
    "NotificationDeliverySummary" character varying(1000) NULL,
    "ResolvedByAdminId" uuid NULL,
    "ResolvedAt" timestamp with time zone NULL,
    "ResolutionNote" character varying(500) NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_SafetyCheckIns" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_SafetyCheckIns_Users_UserId"
        FOREIGN KEY ("UserId") REFERENCES public."Users" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_SafetyCheckIns_Properties_PropertyId"
        FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "IX_SafetyCheckIns_ShareTokenHash"
    ON public."SafetyCheckIns" ("ShareTokenHash");

CREATE INDEX IF NOT EXISTS "IX_SafetyCheckIns_Status_ExpectedCheckInAt"
    ON public."SafetyCheckIns" ("Status", "ExpectedCheckInAt");

CREATE INDEX IF NOT EXISTS "IX_SafetyCheckIns_UserId_CreatedAt"
    ON public."SafetyCheckIns" ("UserId", "CreatedAt");

-- Enable Row Level Security on new tables in Supabase
ALTER TABLE public."PropertySafetyProfiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."EmergencyContacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SafetyCheckIns" ENABLE ROW LEVEL SECURITY;
