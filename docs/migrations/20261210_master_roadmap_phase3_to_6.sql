-- ============================================================================
-- StaySafe / StaySpace BD — Master Roadmap Additive Migration (Sections B-E)
-- Tables: ChatConversations, ChatMessages, DepositLedgers, DepositLedgerEntries,
--         DepositDisputes, WebPushSubscriptions, RoommateProfiles,
--         PropertyQuestions, PropertyVisitSchedules
-- Strictly additive & idempotent — zero destructive changes.
-- Rollback strategy: DROP TABLE IF EXISTS <each new table> CASCADE; (no existing tables altered)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public."ChatConversations" (
    "Id" uuid NOT NULL,
    "PropertyId" uuid NULL,
    "OwnerId" uuid NOT NULL,
    "ParticipantId" uuid NOT NULL,
    "ParticipantRole" character varying(20) NOT NULL DEFAULT 'Seeker',
    "LastMessageAt" timestamp with time zone NOT NULL DEFAULT now(),
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_ChatConversations" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_ChatConversations_Properties_PropertyId" FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE SET NULL,
    CONSTRAINT "FK_ChatConversations_Users_OwnerId" FOREIGN KEY ("OwnerId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_ChatConversations_Users_ParticipantId" FOREIGN KEY ("ParticipantId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS "IX_ChatConversations_Owner_Participant_Prop" ON public."ChatConversations" ("OwnerId", "ParticipantId", "PropertyId");

CREATE TABLE IF NOT EXISTS public."ChatMessages" (
    "Id" uuid NOT NULL,
    "ConversationId" uuid NOT NULL,
    "SenderId" uuid NOT NULL,
    "Body" character varying(2000) NOT NULL,
    "IsRead" boolean NOT NULL DEFAULT false,
    "ReadAt" timestamp with time zone NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_ChatMessages" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_ChatMessages_ChatConversations_ConversationId" FOREIGN KEY ("ConversationId") REFERENCES public."ChatConversations" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_ChatMessages_Users_SenderId" FOREIGN KEY ("SenderId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS "IX_ChatMessages_Conversation_CreatedAt" ON public."ChatMessages" ("ConversationId", "CreatedAt");

CREATE TABLE IF NOT EXISTS public."DepositLedgers" (
    "Id" uuid NOT NULL,
    "PropertyId" uuid NOT NULL,
    "BookingId" uuid NULL,
    "OwnerId" uuid NOT NULL,
    "TenantId" uuid NOT NULL,
    "OriginalAmount" numeric(18,2) NOT NULL,
    "CurrentHeldAmount" numeric(18,2) NOT NULL,
    "TotalDeducted" numeric(18,2) NOT NULL DEFAULT 0,
    "TotalRefunded" numeric(18,2) NOT NULL DEFAULT 0,
    "Status" character varying(32) NOT NULL DEFAULT 'Held',
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_DepositLedgers" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_DepositLedgers_Properties_PropertyId" FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_DepositLedgers_Users_OwnerId" FOREIGN KEY ("OwnerId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_DepositLedgers_Users_TenantId" FOREIGN KEY ("TenantId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS "IX_DepositLedgers_Owner_Status" ON public."DepositLedgers" ("OwnerId", "Status");
CREATE INDEX IF NOT EXISTS "IX_DepositLedgers_Tenant_Status" ON public."DepositLedgers" ("TenantId", "Status");

CREATE TABLE IF NOT EXISTS public."DepositLedgerEntries" (
    "Id" uuid NOT NULL,
    "DepositLedgerId" uuid NOT NULL,
    "ActorId" uuid NOT NULL,
    "EntryType" character varying(32) NOT NULL,
    "Amount" numeric(18,2) NOT NULL,
    "Reason" character varying(500) NOT NULL,
    "EvidenceImageUrl" character varying(500) NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_DepositLedgerEntries" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_DepositLedgerEntries_DepositLedgers_DepositLedgerId" FOREIGN KEY ("DepositLedgerId") REFERENCES public."DepositLedgers" ("Id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "IX_DepositLedgerEntries_Ledger_CreatedAt" ON public."DepositLedgerEntries" ("DepositLedgerId", "CreatedAt");

CREATE TABLE IF NOT EXISTS public."DepositDisputes" (
    "Id" uuid NOT NULL,
    "DepositLedgerId" uuid NOT NULL,
    "OpenedByUserId" uuid NOT NULL,
    "Reason" character varying(1000) NOT NULL,
    "EvidenceImageUrl" character varying(500) NULL,
    "Status" character varying(32) NOT NULL DEFAULT 'Open',
    "ResolvedByAdminId" uuid NULL,
    "ResolutionNote" character varying(1000) NULL,
    "ResolvedAt" timestamp with time zone NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_DepositDisputes" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_DepositDisputes_DepositLedgers_DepositLedgerId" FOREIGN KEY ("DepositLedgerId") REFERENCES public."DepositLedgers" ("Id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "IX_DepositDisputes_Status_CreatedAt" ON public."DepositDisputes" ("Status", "CreatedAt");

CREATE TABLE IF NOT EXISTS public."WebPushSubscriptions" (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "Endpoint" character varying(1000) NOT NULL,
    "P256dh" character varying(300) NOT NULL,
    "Auth" character varying(200) NOT NULL,
    "IsActive" boolean NOT NULL DEFAULT true,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_WebPushSubscriptions" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_WebPushSubscriptions_Users_UserId" FOREIGN KEY ("UserId") REFERENCES public."Users" ("Id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "IX_WebPushSubscriptions_User_Active" ON public."WebPushSubscriptions" ("UserId", "IsActive");

CREATE TABLE IF NOT EXISTS public."RoommateProfiles" (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "IsOptedIn" boolean NOT NULL DEFAULT false,
    "PreferredArea" character varying(100) NOT NULL DEFAULT 'Dhaka',
    "MaxBudget" numeric(18,2) NOT NULL DEFAULT 8000,
    "SleepSchedule" character varying(32) NOT NULL DEFAULT 'Flexible',
    "FoodPreference" character varying(32) NOT NULL DEFAULT 'Any',
    "SmokingPolicy" character varying(32) NOT NULL DEFAULT 'NoSmoking',
    "StudyWorkMode" character varying(32) NOT NULL DEFAULT 'Quiet',
    "CleanlinessLevel" integer NOT NULL DEFAULT 4,
    "Bio" character varying(500) NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_RoommateProfiles" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_RoommateProfiles_Users_UserId" FOREIGN KEY ("UserId") REFERENCES public."Users" ("Id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IX_RoommateProfiles_UserId" ON public."RoommateProfiles" ("UserId");

CREATE TABLE IF NOT EXISTS public."PropertyQuestions" (
    "Id" uuid NOT NULL,
    "PropertyId" uuid NOT NULL,
    "AskedByUserId" uuid NOT NULL,
    "QuestionText" character varying(600) NOT NULL,
    "AnswerText" character varying(1000) NULL,
    "AnsweredByUserId" uuid NULL,
    "AnsweredAt" timestamp with time zone NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_PropertyQuestions" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_PropertyQuestions_Properties_PropertyId" FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_PropertyQuestions_Users_AskedByUserId" FOREIGN KEY ("AskedByUserId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS "IX_PropertyQuestions_Property_CreatedAt" ON public."PropertyQuestions" ("PropertyId", "CreatedAt");

CREATE TABLE IF NOT EXISTS public."PropertyVisitSchedules" (
    "Id" uuid NOT NULL,
    "PropertyId" uuid NOT NULL,
    "SeekerId" uuid NOT NULL,
    "OwnerId" uuid NOT NULL,
    "ScheduledStartUtc" timestamp with time zone NOT NULL,
    "DurationMinutes" integer NOT NULL DEFAULT 30,
    "Notes" character varying(500) NULL,
    "Status" character varying(32) NOT NULL DEFAULT 'Requested',
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    "UpdatedAt" timestamp with time zone NULL,
    "IsDeleted" boolean NOT NULL DEFAULT false,
    CONSTRAINT "PK_PropertyVisitSchedules" PRIMARY KEY ("Id"),
    CONSTRAINT "FK_PropertyVisitSchedules_Properties_PropertyId" FOREIGN KEY ("PropertyId") REFERENCES public."Properties" ("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_PropertyVisitSchedules_Users_SeekerId" FOREIGN KEY ("SeekerId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT,
    CONSTRAINT "FK_PropertyVisitSchedules_Users_OwnerId" FOREIGN KEY ("OwnerId") REFERENCES public."Users" ("Id") ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS "IX_PropertyVisitSchedules_Property_Start" ON public."PropertyVisitSchedules" ("PropertyId", "ScheduledStartUtc");

ALTER TABLE public."ChatConversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ChatMessages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."DepositLedgers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."DepositLedgerEntries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."DepositDisputes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."WebPushSubscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."RoommateProfiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PropertyQuestions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PropertyVisitSchedules" ENABLE ROW LEVEL SECURITY;
