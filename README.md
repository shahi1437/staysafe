# StaySpace Bangladesh

Universal residential discovery, booking, digital lease management, and verification platform for families, working professionals, bachelors, and students across all 8 divisions of Bangladesh.

---

## Project Folder Structure

```text
stayspace/
|-- src/                              # ASP.NET Core 9 Clean Architecture Backend
|   |-- StaySpace.Domain/             # Core Entities, Value Types, Enums (UserRole, PaymentMethod, etc.)
|   |-- StaySpace.Application/        # DTOs, Service Interfaces, Validation Exceptions
|   |-- StaySpace.Infrastructure/     # EF Core DbContext, Configurations, Services, DatabaseSeeder
|   |-- StaySpace.API/                # REST Controllers split strictly by Actor:
|   |   |-- Controllers/Client/       # Public, Seeker, Tenant & Owner endpoints (/api/v1/client/*)
|   |   |-- Controllers/Admin/        # SuperAdmin management endpoints (/api/v1/admin/*)
|   |   |-- Controllers/Police/       # Verification-only Police Officer APIs (/api/v1/police/*)
|   |   |-- Extensions/               # ClaimsPrincipalExtensions, UploadSecurityHelper (magic-byte check)
|   |   |-- Middlewares/              # GlobalExceptionMiddleware
|-- StaySpace.Client/                 # React 19 + TypeScript + Vite Public/Seeker/Tenant/Owner App
|   |-- src/
|   |   |-- components/               # Reusable layout (Navbar, Footer, Portals), UI (BrandLogo, Modal), Payments
|   |   |-- data/                     # Bangladesh 8 divisions -> 64 districts -> 495+ upazilas -> 4540 unions
|   |   |-- features/                 # Feature-sliced UI (auth, guest, search, properties, tenant, owner, pricing, engagement, profile)
|   |   |-- lib/                      # Axios apiClient, cn helper, offline keyword AI assistant
|   |   |-- routes/                   # ClientRoutes.tsx
|   |   |-- store/                    # Zustand stores (auth, i18n BN/EN, theme Light/Dark/Teal, search filters)
|-- StaySpace.Admin/                  # Isolated Dual-Actor Governance & Police Verification Portal
|   |-- src/
|   |   |-- features/police-portal/   # Separate Police Officer verification workspace (/police/*)
|   |   |-- features/                 # SuperAdmin modules (dashboard, kyc, police provisioning, moderation, ads, subscriptions, audit)
|   |   |-- routes/                   # Strict role separation between /admin/* (SuperAdmin) and /police/* (Police)
|-- tests/StaySpace.Tests/            # End-to-end automated security & SRS verification suite
|-- docs/                             # Database SQL scripts & maintenance guides
```

---

## Key Security & Role Architecture

- **Client App (`StaySpace.Client`):** Serves Guests, Seekers, Tenants, and Property Owners only. Public self-registration only allows `Seeker`, `Tenant`, and `Owner` (`SuperAdmin` downgrades to `Seeker`; `Police` self-registration is blocked).
- **Admin App (`StaySpace.Admin`):** Houses two strictly separated actors with separate API routes, guards, and layouts:
  - **SuperAdmin (`/admin/*`):** Owner KYC approval, property moderation, ad/refund review, officer provisioning (`POST /api/v1/admin/police/officers`), and audit logs.
  - **Police (`/police/*`):** Verification-only access (`POST /api/v1/police/auth/login`) to search verified resident/property records and view audit trails (`PoliceAccessLogs`).

---

## Local Development Commands

### 1. Backend API (.NET 9)
```powershell
dotnet run --project .\src\StaySpace.API\StaySpace.API.csproj
# Runs on http://localhost:5000 (Swagger at /swagger)
```

### 2. Client Frontend (Port 5173)
```powershell
cd StaySpace.Client
npm install
npm run dev
```

### 3. Admin & Police Portal (Port 5174)
```powershell
cd StaySpace.Admin
npm install
npm run dev
```

### 4. Verification Checks
```powershell
# TypeScript strict check
cd StaySpace.Client; npx tsc -b --noEmit
cd ..\StaySpace.Admin; npx tsc -b --noEmit

# Security & SRS automated suite
dotnet run --project .\tests\StaySpace.Tests\StaySpace.Tests.csproj

# Unit tests
dotnet test .\tests\StaySpace.UnitTests
```

---

## Deployment Notes

- **Vercel (Frontend):** Both `StaySpace.Client` and `StaySpace.Admin` deploy from `main` using `vercel.json` API proxy rewrites.
- **MonsterASP / IIS (Backend):**
  ```powershell
  dotnet publish .\src\StaySpace.API\StaySpace.API.csproj -c Release -o .\publish_backend
  ```
  Zip the contents of `publish_backend` and upload to `/wwwroot` after stopping the site in the MonsterASP dashboard.
- **Secrets:** Never put secrets in `appsettings.json`. Production values (`ConnectionStrings:PostgreSqlConnection`, `Jwt:Key`, `SslCommerz:StorePassword`) live in the Git-ignored `src/StaySpace.API/appsettings.Production.json`, which `dotnet publish` copies into the output. Local development uses `dotnet user-secrets`.
- **Email (required):** Sign-up codes are sent through Brevo. Add this to `appsettings.Production.json` before publishing, otherwise nobody can register:
  ```json
  "Email": { "BrevoApiKey": "...", "SenderEmail": "an address verified in Brevo", "SenderName": "StaySpace Bangladesh" }
  ```
- **Uploads:** Never delete `wwwroot/uploads` on the server; it holds the listing photos.
- **Monitoring (optional):** Point UptimeRobot at `http://staysafe-bd.runasp.net/api/v1/health` every 5 minutes, which also keeps the safety timers running. Set `Sentry:Dsn` on the server, and `VITE_SENTRY_DSN` and `VITE_CLOUDFLARE_ANALYTICS_TOKEN` in Vercel.
- **Push notifications (optional):** `WebPush:PublicKey` and `WebPush:PrivateKey` in `appsettings.Production.json`.
- **Supabase PostgreSQL:** Run [supabase_cleanup_and_sync.sql](docs/supabase_cleanup_and_sync.sql) in the Supabase SQL Editor when updating an existing database with the new zero-commission plans and universal seed text.
