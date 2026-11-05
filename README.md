# StaySpace — Full-Stack Production Architecture
> **A SaaS-Based House, Hostel, Room & Seat Booking & Rental Management Platform**  
> **Client / Student:** Shahidur Rahman Shahi (DIU ID: 0242310005341437)  
> **Supervisor:** Mr. Md. Sohag Ali  
> **Specification:** `shahi1437 mid defence slide.pdf` (Daffodil International University)

---

## 🏗️ System Architecture Overview

StaySpace is built on an enterprise-grade Clean Architecture ecosystem adhering strictly to the **Single Responsibility Principle (SRP)**, strict layer decoupling, and modern visual design.

```
d:\shahi-paid\
├── src/                                   # BACKEND: ASP.NET Core 8 Web API & Clean Architecture
│   ├── StaySpace.Domain/                  # Core Business Entities, Enums & Domain Contracts
│   ├── StaySpace.Application/             # Use-Case DTOs, Business Rules & Service Interfaces
│   ├── StaySpace.Infrastructure/          # EF Core DbContext, PostgreSQL/SQLite, Dynamic Search & Seeders
│   └── StaySpace.API/                     # REST Controllers, JWT Bearer Auth, CORS & Swagger
│
├── StaySpace.Client/                      # FRONTEND 1: Public Guest + Tenant Portal + Owner Portal
│   ├── Port: 5173                         # URL: http://localhost:5173
│   └── Tech: Vite 7 + React 19 + TypeScript + Tailwind v4 + Zustand + Lucide
│
└── StaySpace.Admin/                       # FRONTEND 2: Isolated Backoffice Admin Console
    ├── Port: 5174                         # URL: http://localhost:5174 (e.g. admin.stayspace.com)
    └── Tech: Vite 7 + React 19 + TypeScript + Tailwind v4 + Recharts + React Query
```

---

## ⚡ Quick Start & Run Commands

You can run the entire platform across 3 terminals:

### Terminal 1: Backend API (Port 5000)
```powershell
cd D:\shahi-paid
dotnet run --project src\StaySpace.API\StaySpace.API.csproj
```
- 👉 **API Base URL**: `http://localhost:5000/api/v1`
- 👉 **Swagger UI & OpenAPI Docs**: `http://localhost:5000/swagger`
- *Note:* The backend automatically runs database initialization and seeds comprehensive Dhaka properties, rooms, beds, and users on startup into `stayspace.db` (zero configuration needed).

### Terminal 2: Client & Landlord App (Port 5173)
```powershell
cd D:\shahi-paid\StaySpace.Client
npm run dev
```
- 👉 **Client URL**: `http://localhost:5173`

### Terminal 3: Isolated Admin Backoffice (Port 5174)
```powershell
cd D:\shahi-paid\StaySpace.Admin
npm run dev
```
- 👉 **Admin URL**: `http://localhost:5174/admin`

---

## 🔑 Pre-Seeded Demonstration Accounts

All roles come pre-seeded with realistic Dhaka properties (Dhanmondi, Bashundhara, Mirpur, Uttara), rooms, beds, invoices, digital agreements, and maintenance tickets:

| Actor Role | Portal URL | Seeded Email | Password | Details |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | `http://localhost:5174/admin/login` | `admin@stayspace.com` | `Admin@12345` | KYC approval, property moderation, SaaS plans, platform analytics |
| **Property Owner** | `http://localhost:5173/login` | `karim@stayspace.com` | `Owner@12345` | Karim Uddin (3 properties in Dhanmondi, Bashundhara, Mirpur) |
| **Property Owner** | `http://localhost:5173/login` | `hasan@stayspace.com` | `Owner@12345` | Hasan Mahmud (Uttara flat) |
| **Tenant / Boarder**| `http://localhost:5173/login` | `shahi@diu.edu.bd` | `Tenant@12345` | Shahidur Rahman Shahi (Active tenant in Dhanmondi Bed A) |
| **Tenant / Boarder**| `http://localhost:5173/login` | `mahmud@diu.edu.bd` | `Tenant@12345` | Mahmudul Hasan (Active tenant in Dhanmondi Bed 101) |
| **New Seeker** | `http://localhost:5173/login` | `tanvir@diu.edu.bd` | `Seeker@12345` | Tanvir Hossain (General room/seat searcher) |

---

## 💎 Backend Architecture Deep Dive

### 1. `StaySpace.Domain`
- **Identity:** `ApplicationUser`, `OwnerKycDocument`.
- **Properties & Units:** `Property`, `Building`, `Room`, `Seat`, `Amenity`, `PropertyAmenity`, `PropertyImage`.
- **Tenancy Lifecycle:** `Booking`, `RentalAgreement`.
- **Financials:** `Invoice`, `InvoiceItem`, `Payment`.
- **Operations:** `Complaint`.
- **SaaS Subscriptions:** `SubscriptionPlan`, `OwnerSubscription`.
- **Enums (Strict Typing):** `UserRole`, `PropertyType`, `RentalTarget`, `GenderTarget`, `SeatStatus`, `BookingStatus`, `InvoiceStatus`, `PaymentMethod`, `ComplaintStatus`.

### 2. `StaySpace.Application`
- **Monotone & Single Responsibility:** 1 file per DTO, request, response, and service interface.
- **Unified Response Wrapping:** `ApiResponse<T>` with standard format `{ isSuccess, message, data, errors }`.
- **Pagination Contracts:** `PagedResult<T>` with page metadata.
- **Interfaces:** `ISearchEngineService`, `IPropertyService`, `IBookingService`, `IBillingService`, `IComplaintService`, `IAdminService`, `IAuthService`.

### 3. `StaySpace.Infrastructure`
- **Database Engine Strategy:**
  - **SQLite Zero-Setup Mode (`stayspace.db`):** Preconfigured for zero-friction local development and presentation without requiring external servers.
  - **PostgreSQL Ready:** Production connection string support (`Host=localhost;Database=stayspace_prod;...`) via `Npgsql.EntityFrameworkCore.PostgreSQL`.
- **Dynamic Search Engine (`PropertySearchEngineService.cs`):** Real database-level query optimization with `IQueryable` text matching, faceted filters (City, Area, Property Type, Gender, Price Range, Amenities), live bed vacancy joins, server-side sorting, and pagination.
- **Database Seeder (`DatabaseSeeder.cs`):** Automatically initializes realistic accommodation portfolios with live occupancy.

### 4. `StaySpace.API`
- **Client Controllers:**
  - `SearchController` (`api/v1/client/search`)
  - `AuthController` (`api/v1/client/auth/login`, `register`)
  - `PropertiesController` (`api/v1/client/properties`)
  - `BookingsController` (`api/v1/client/bookings`)
  - `BillingController` (`api/v1/client/billing`)
  - `ComplaintsController` (`api/v1/client/complaints`)
- **Admin Controllers (Isolated URL namespace):**
  - `AdminAuthController` (`api/v1/admin/auth/login`)
  - `AdminAnalyticsController` (`api/v1/admin/analytics`)
  - `AdminKycController` (`api/v1/admin/owner-kyc`)
  - `AdminModerationController` (`api/v1/admin/property-moderation`)
  - `AdminSubscriptionsController` (`api/v1/admin/subscription-plans`)
  - `AdminAuditController` (`api/v1/admin/audit-logs`)
- **Middlewares & Security:** `GlobalExceptionMiddleware` (standardized error responses), JWT Bearer authentication, and Swagger authorization annotations.

---

## 🎨 Frontend Ecosystem

| Specification | StaySpace.Client | StaySpace.Admin |
| :--- | :--- | :--- |
| **Port & URL** | `http://localhost:5173` | `http://localhost:5174/admin` |
| **Primary Theme** | Emerald & Teal (`#0d9488`, `teal-600`) | Deep Navy & Indigo (`#0f172a`, `#4f46e5`) |
| **Target Audience** | Students, Bachelors, Families, Landlords | Platform Super Administrators |
| **Separation** | Regular users never download Admin code | Isolated bundle & routes at separate URL |

---

## 🛡️ Presentation & Defense Readiness

- **Defense Slides Source:** `shahi1437 mid defence slide.pdf` (Daffodil International University).
- **Core Value Delivered:** Solves bachelor housing discrimination, irregular rent collection, physical cash disputes, and unverified landlords through an end-to-end digital ecosystem.
