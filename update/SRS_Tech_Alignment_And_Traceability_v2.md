# StaySpace (StaySafe BD) — Final SRS Technical Alignment & Verification Matrix (v2)

This addendum aligns **HRMS - Final SRS.pdf** with the implemented production architecture and updated traceability matrix.

---

## 1. System Architecture & Technology Stack Alignment
| Layer | Legacy SRS Draft Placeholder | Implemented StaySpace Stack |
|---|---|---|
| **Web Client Portal** | Generic HTML/Blade/PHP views | **React 19 + TypeScript + Vite 6 + TailwindCSS 4 + Zustand + React Query** (`StaySpace.Client`) |
| **Super Admin Portal** | Combined admin scripts | **Dedicated React 19 + TypeScript SPA** (`StaySpace.Admin`) |
| **Application Backend** | Node.js / PHP reference note | **ASP.NET Core 8 Web API (Clean Architecture: Domain / Application / Infrastructure / API)** |
| **ORM & Persistence** | Raw SQL / Mongo stub | **Entity Framework Core 8** with **Supabase PostgreSQL** (`Npgsql`) & **SQLite** fallback |
| **Authentication & Security** | Basic session / SHA-256 | **JWT Bearer + PBKDF2-HMAC-SHA256 (100,000 iterations) + Role-based `[Authorize]` + Claim Scope IDOR Guards** |
| **Payment Integration** | SSLCommerz / bKash placeholder | **HMAC-SHA256 Signed Payment Gateway Simulator** (`bKash`, `Nagad`, `SSLCommerz`, `Card`, `Cash`) |

---

## 2. Corrected Traceability Matrix (`BR` → `FR`)
The following corrections fix legacy traceability mapping ambiguities in the thesis SRS:

| Business Rule / Requirement | Corrected Requirement Mapping | Implemented Code Modules |
|---|---|---|
| **BR-1** User Auth & Role Access | **FR-0 (RBAC)** + Identity Verification | `AuthService`, `ClaimsPrincipalExtensions`, `TokenService`, `[Authorize]` controllers |
| **BR-2** Property Discovery & GPS Proximity | **FR-1, FR-2** Multi-criteria Search, Flat Size/Rooms, GPS Haversine Radius, Related Ads Fallback | `PropertySearchEngineService`, `SearchPage.tsx`, `EngagementController` (`/saved-searches`) |
| **BR-3** Tenant Identity & Law-Enforcement Compliance | **FR-11, FR-12** *(previously mis-mapped)* Tenant NID/Docs, Owner Tenant Check-in/Check-out History, Verified Police Lookup & Immutable Logs | `TenantComplianceService`, `PolicePortalService`, `TenantProfilePage.tsx`, `OwnerTenantsPage.tsx`, `PolicePortalPage.tsx`, `AdminPolicePage.tsx` |
| **BR-4** Favorites & Real-time Alerts | **FR-3, FR-4** Bookmark/Wishlist & Nearby Search Alerts | `EngagementService`, `FavoritesPage.tsx`, `NotificationsPage.tsx` |
| **BR-5** Direct Host Communication | **FR-5** Auth-gated `tel:`, `sms:`, `mailto:`, and Booking Enquiry | `PropertyService`, `PropertyDetailPage.tsx` |
| **BR-6** Verified Reviews | **FR-7** Checked-in/Former Tenant 0–5 Star Rating Guard | `EngagementService.SubmitReviewAsync`, `PropertyDetailPage.tsx` |
| **BR-7** Promoted Ads, Boost & Early Refund | **FR-8, FR-9, FR-10** *(previously mis-mapped)* Property Edit, `<= 3 MB` Upload, Ad Campaign Extension, Signed Boost Payment, Pro-Rata Refunds | `AdvertisementService`, `PaymentGatewayService`, `OwnerAdsPage.tsx`, `EditPropertyPage.tsx`, `AdminAdsPage.tsx` |

---

## 3. Non-Functional & Security Verification Checklist
- **NFR-1 Search Latency (`<= 1s` target):** Composite DB index `IX_Properties_Search_Perf` (`IsApproved, IsActive, IsDeleted, City, BaseRent`) + `QueryElapsedMs` stopwatch telemetry returned in `PagedResult<T>`.
- **NFR-2 Media Upload Limit (`<= 3 MB`, SRS DR-1):** Enforced server-side in `PropertiesController.UploadImage` & `TenantComplianceController.UploadDocument` (`MaxImageBytes = 3 * 1024 * 1024`, `.jpg/.jpeg/.png/.webp` MIME & extension checks) and client-side in `PropertyPhotoUploader.tsx`.
- **NFR-3 Payment Webhook Integrity:** `PaymentGatewayService` verifies `X-StaySpace-Signature` using `HMAC-SHA256` constant-time equality (`CryptographicOperations.FixedTimeEquals`), currency (`BDT`), exact `ExpectedAmount`, expiration, and idempotency before transitioning Invoices, Booking Deposits, or Ad Boosts.
- **NFR-4 Law-Enforcement Privacy Guardrail:** `PolicePortalService.SearchAsync` requires `VerificationStatus == "Verified"`, non-empty `Reason` (`>= 5` chars) + `CaseReferenceNumber`, and writes `PoliceAccessRequest` + `PoliceAccessLog` + `AuditLog` on every lookup.
- **NFR-5 OWASP BOLA / Privilege Escalation Prevention:** Zero query-string identity trust on mutations; `User.GetUserId()` & `User.CanAccessUserScope(...)` enforced across Owner/Tenant/Police/Admin endpoints.
