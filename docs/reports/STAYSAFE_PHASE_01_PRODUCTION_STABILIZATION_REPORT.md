# STAYSAFE — PHASE 01 PRODUCTION STABILIZATION REPORT

Generated: 2026-12-10 (Asia/Dhaka UTC+6)
Repository: `https://github.com/shahi1437/staysafe`
Working Branch: `feat/women-solo-safety-hardening` (PR #2 → `chore/security-baseline-20261210-005020`)

---

## 1. Executive Summary
- **Backend, Database, Data Quality & CI:** **PASS** — Backend Release build succeeds with 0 warnings / 0 errors; **88 / 88** automated security, concurrency, safety, and data-quality tests pass on `.NET 8.0.34`; Supabase PostgreSQL 17.11 has all 38 `public` tables (including the additive `women_solo_safety_mode` migration `20261210071053` applied after a verified 35-table / 195-row logical backup) with zero orphan records.
- **Client & Admin Frontends:** **PASS** — Both `StaySpace.Client` and `StaySpace.Admin` pass `oxlint` (0 errors) and production `tsc -b && vite build`; Vercel production (`https://staysafe-bd.vercel.app/`, `https://staysafe-4ux1.vercel.app/`) and PR #2 previews respond `HTTP 200`.
- **Production MonsterASP HTTP:** **PASS (Older Build Live)** — `http://staysafe-bd.runasp.net/` and `http://staysafe-bd.runasp.net/api/v1/client/search?pageSize=20` respond `HTTP 200`; however, live probe confirmed the deployed binary predates the Women & Solo Safety and Data-Quality fixes (`womenSoloSafeOnly=true` was ignored). Fresh Release zip (`publish-staysafe-api-release.zip`, 16.46 MB) is ready for `/wwwroot` deployment.
- **External Blockers:** MonsterASP HTTPS/TLS (`ERR_CONNECTION_RESET` — FreeSite SSL not yet bound), MonsterASP control-panel deployment access, automated Browser E2E (Playwright/Chrome remote debugging unavailable locally), and optional Brevo SMTP / VAPID credentials remain **BLOCKED** pending owner/provider action.

---

## 2. Original System Status
- MonsterASP HTTP API recently recovered from HTTP 502.5 after environment variables were added; `GET /api/v1/client/search?pageSize=5` returned JSON.
- Vercel Client (`https://staysafe-bd.vercel.app/`) displayed 9 approved property listings.
- HTTPS on `https://staysafe-bd.runasp.net/` failed TLS handshake (`ERR_CONNECTION_RESET`).
- Property data contained suspicious location combinations (`Title="Dhanmondid"`, `Area="Ashulia"`, `City="Tangail"`) and repeated cover image URLs across multiple listings.
- PR #1 (`feat/women-solo-safety`) was merged into `chore/security-baseline-20261210-005020`; PR #2 (`feat/women-solo-safety-hardening`) was open.

---

## 3. Complete Audit Findings
- **Git & PRs (`PASS`):** Branches `main`, `chore/security-baseline-20261210-005020`, `feat/women-solo-safety` (PR #1 merged), `feat/women-solo-safety-hardening` (PR #2 open). Pre-existing unstaged BOM-only diff in `src/StaySpace.API/appsettings.json` preserved untouched.
- **Backup Bundle (`PASS`):** `staysafe-backup-20261210-005020.bundle` (3.2 MB) verified via `git bundle verify` (`is okay`). Logical Supabase backup saved to `C:\Users\hafij\OneDrive\Desktop\Stay_Safe\supabase-public-backup-20261210.json` (35 tables, 195 rows, 75.38 KB).
- **Supabase Integrity (`PASS`):** 38 `public` tables (35 original + 3 Women & Solo Safety tables), all with `rls_enabled = true`; `orphan_rooms = 0`, `orphan_seats = 0`, `orphan_bookings = 0`.
- **SSLCommerz Mode (`PASS`):** Strictly preserved in Developer/Sandbox mode (`IsSandbox: true`, `sandbox.sslcommerz.com`).

---

## 4. P0 / P1 / P2 / P3 Issue List
| Priority | Issue | Status |
|---|---|---|
| **P0** | MonsterASP HTTPS TLS handshake reset (`staysafe-bd.runasp.net:443`) blocks switching Vercel rewrites to HTTPS | **BLOCKED** (MonsterASP SSL activation required) |
| **P0** | MonsterASP `/wwwroot` currently serves pre-Safety binary (ignores `womenSoloSafeOnly=true`) | **BLOCKED** (Manual `/wwwroot` upload of `publish-staysafe-api-release.zip` required) |
| **P1** | Missing Area↔City location validation allowed contradictory combinations (e.g., `Area="Ashulia"`, `City="Tangail"`) | **PASS** (Fixed in `PropertyService.cs` + `DataQuality-01`) |
| **P1** | `PropertyService.CreatePropertyAsync` stamped the same hardcoded Unsplash URL onto every property without a photo, causing repeated listing images | **PASS** (Fixed in `PropertyService.cs` + `PropertyCard.tsx` + `DataQuality-02`) |
| **P1** | Legacy properties with stale `RoomCount=1` displayed `1` instead of actual room count (`6` / `2`) in search and details | **PASS** (Fixed via `Math.Max(RoomCount, Rooms.Count)` + `DataQuality-03`) |
| **P2** | `PublicSafetySharePage` treated HTTP 429 rate-limit as an invalid/expired link | **PASS** (Fixed in PR #2 — CodeRabbit finding) |
| **P2** | `SafetyService.GetSafetyAuditLogsAsync` returned empty `ActorEmail` for user-triggered events | **PASS** (Fixed in PR #2 — resolves email or `user:{ActorId}`) |
| **P2** | `AdminSafetyPage` did not invalidate audit query after verify/resolve or show audit fetch errors | **PASS** (Fixed in PR #2 — CodeRabbit findings) |
| **P2** | Historical commit `557bdbf` (2026-11-05) previously held Supabase credentials (removed in `2a71201`) | **BLOCKED** (Owner-authorized credential rotation recommended) |
| **P3** | `PropertyCard.tsx` `onError` handler lacked fallback loop guard | **PASS** (Fixed via `dataset.fallbackApplied = '1'`) |

---

## 5. Root Cause Analysis
1. **Location Mismatch:** `PropertyService.ValidatePropertyDto` checked non-empty `Area` and `City` individually but never checked consistency between known Bangladesh areas and their parent cities/districts.
2. **Repeated Cover Images:** `PropertyService.CreatePropertyAsync` fell back to a single hardcoded Unsplash URL (`photo-1555854877-bab0e564b8d5`), persisting identical cover URLs across unrelated properties, and `PropertyCard.tsx` used a single static fallback URL.
3. **Stale `RoomCount`:** Older rows had default `RoomCount = 1` while containing 2–6 rows in `Rooms`; `p.RoomCount > 0 ? p.RoomCount : p.Rooms.Count` returned `1` instead of `Math.Max(p.RoomCount, p.Rooms.Count)`.
4. **MonsterASP HTTPS Failure:** TCP port 443 connects to `178.63.129.219`, but IIS/SNI immediately resets the connection because no SSL certificate is bound to `staysafe-bd.runasp.net`.

---

## 6. Backend Fixes — **PASS**
- [PropertyService.cs](../../src/StaySpace.Infrastructure/Services/PropertyService.cs):
  - Added `ValidateLocationConsistency` rejecting contradictory known Bangladesh Area↔City pairs (e.g., `Ashulia` + `Tangail`, `Dhanmondi` + `Chattogram`).
  - Expanded `ResolveCoordinates` with `Banani`, `Gulshan`, `Badda`, `Tangail`, `Gazipur`, `Narayanganj`, `Cox's Bazar`, `Bogura`, `Jashore`.
  - Deduplicated `ImageUrls` and removed hardcoded duplicate fallback Unsplash URL stamping (`CoverImageUrl = null` when no photo uploaded).
  - Updated `RoomCount` projection to `Math.Max(p.RoomCount, p.Rooms.Count)`.
- [PropertySearchEngineService.cs](../../src/StaySpace.Infrastructure/Services/PropertySearchEngineService.cs): Updated both GPS and non-GPS projections to `Math.Max(p.RoomCount, p.Rooms.Count)`.
- [SafetyService.cs](../../src/StaySpace.Infrastructure/Services/SafetyService.cs), [Program.cs](../../src/StaySpace.API/Program.cs), [SafetyController.cs](../../src/StaySpace.API/Controllers/Client/SafetyController.cs), [AdminSafetyController.cs](../../src/StaySpace.API/Controllers/Admin/AdminSafetyController.cs): Fixed-window rate limiting (`SafetyPublicShare`, `SafetySos`), `GET /api/v1/admin/safety/audit-logs`, actor email resolution fallback.

---

## 7. Frontend Fixes — **PASS**
- [PropertyCard.tsx](../../StaySpace.Client/src/features/search/components/PropertyCard.tsx): Replaced single `PLACEHOLDER_IMG` with deterministic per-property fallback selection (`getFallbackImage(property.id)`) and `dataset.fallbackApplied` loop-prevention guard.
- [PublicSafetySharePage.tsx](../../StaySpace.Client/src/features/safety/PublicSafetySharePage.tsx): Distinct HTTP 429 rate-limit message with **Retry Now** action.
- [SafetyHubPage.tsx](../../StaySpace.Client/src/features/safety/SafetyHubPage.tsx): Added user-initiated Telegram share link alongside WhatsApp and SMS.

---

## 8. Admin Fixes — **PASS**
- [AdminSafetyPage.tsx](../../StaySpace.Admin/src/features/safety/AdminSafetyPage.tsx): Added **Audit History** tab, error/retry UI on failed audit fetches, and `['admin-safety-audit-logs']` query invalidation after verification/resolution mutations.

---

## 9. Database Findings — **PASS**
- Supabase PostgreSQL `17.11.0.003` (`hgsbbpmfzvgwdecagmfx`, `eu-north-1`, `ACTIVE_HEALTHY`).
- 38 `public` tables, all with `rls_enabled = true`.
- 0 orphan `Rooms`, 0 orphan `Seats`, 0 orphan `Bookings`.
- Tracked migration `20261210071053_women_solo_safety_mode` verified (`PropertySafetyProfiles`: 3 indexes, 1 FK; `EmergencyContacts`: 2 indexes, 1 FK; `SafetyCheckIns`: 4 indexes, 2 FKs).

---

## 10. Property Data Quality Findings (Existing Supabase Records — Owner Confirmation Required)
No existing owner rows were silently overwritten. The following existing records in `public."Properties"` require owner confirmation before editing:
1. **`888e6940-acd7-452b-ab41-534a6e069878`** (Owner: `samiulislam07186@gmail.com` — **real user record**):
   - `Title="Dhanmondid"`, `Area="Ashulia"`, `City="Tangail"`, `Address="savar dhaka"`, `RoomCount=1` (actual rooms: `6`).
   - **Action:** Confirm with owner whether `City` should be `Dhaka` / `Savar` and whether `Title` should be corrected.
2. **Repeated Cover Image URLs (seed/test records):**
   - `photo-1555854877-bab0e564b8d5` shared by 3 properties (`Dhanmondi Executive Boys Hostel & Mess`, `Dhanmondid`, `house`).
   - `photo-1522708323590-d24dbb6b0267` shared by 2 properties (`Sylhet Surma Valley Ladies Residency`, `Bashundhara Ladies Residence & Suites`).
   - `photo-1502672260266-1c1ef2d93688` shared by 2 properties (`Chattogram GEC Heights`, `Mirpur-2 Executive Bachelor Mess`).
   - **Action:** Confirm if seed listings (`karim@stayspace.com` / `hasan@stayspace.com`) should be updated with unique cover photos.

---

## 11. Security Audit Results — **PASS (Active Code) / BLOCKED (Historical Rotation)**
- JWT signing/validation, role-based authorization, IDOR guards, private KYC document protection, SHA-256 share token hashing, independent `Safety:CronSecret` with `FixedTimeEquals`, rate limiting, `Cache-Control: no-store`, and sanitized 503 DB error responses all verified.
- Zero secrets in staged/committed diffs; `SAFETY_CRON_SECRET` stored securely in local User Secrets & GitHub Secrets.
- Historical commit `557bdbf` (2026-11-05) previously exposed Supabase pooler credentials (removed in `2a71201`) → owner-authorized credential rotation recommended.

---

## 12. MonsterASP Deployment Status — **PASS (HTTP Live, Older Build) / BLOCKED (New Release Deploy)**
- `GET http://staysafe-bd.runasp.net/` → `HTTP 200` (1522ms).
- `GET http://staysafe-bd.runasp.net/api/v1/client/search?pageSize=20` → `HTTP 200` (717ms).
- Fresh Release package ready at `C:\Users\hafij\OneDrive\Desktop\Stay_Safe\publish-staysafe-api-release.zip` (16.46 MB, 63 files, `net8.0`, `OutOfProcess` `web.config`). Deployment to `/wwwroot` is **BLOCKED** pending MonsterASP File Manager / WebDeploy access.

---

## 13. HTTPS / SSL Status — **BLOCKED**
- DNS `staysafe-bd.runasp.net` → `178.63.129.219`; TCP 443 open; TLS handshake forcibly closed by remote host (`ERR_CONNECTION_RESET`).
- Vercel `vercel.json` rewrites intentionally kept on `http://` until MonsterASP binds a valid TLS certificate.

---

## 14. Vercel Deployment Status — **PASS (Live & Previews) / BLOCKED (HTTPS Rewrite Switch)**
- `https://staysafe-bd.vercel.app/` → `HTTP 200` (263ms); `/api/v1/client/search?pageSize=5` proxy → `HTTP 200` (473ms).
- `https://staysafe-4ux1.vercel.app/` → `HTTP 200` (592ms).
- PR #2 Vercel previews (`staysafe-bd` & `staysafe-4ux1`) both `SUCCESS`.

---

## 15. Backend Test Results — **PASS**
- `dotnet build .\StaySpace.sln -c Release`: **0 Warnings, 0 Errors**.
- `StaySpace.Tests.dll` (`.NET 8.0.34`): **88 / 88 PASS** (57 baseline + 28 Women & Solo Safety + 3 Phase 1 Data-Quality regression tests).

---

## 16. Client Build & Lint Results — **PASS**
- `npm run lint` (`oxlint`): **0 errors** (80 pre-existing warnings).
- `npm run build` (`tsc -b && vite build`): **PASS** (2.46s).

---

## 17. Admin Build & Lint Results — **PASS**
- `npm run lint` (`oxlint`): **0 errors** (4 pre-existing warnings).
- `npm run build` (`tsc -b && vite build`): **PASS** (1.91s).

---

## 18. Browser E2E Test Results — **BLOCKED / NOT TESTED**
- Playwright CLI and Chrome DevTools remote debugging (`DevToolsActivePort`) are unavailable in this local environment; interactive E2E browser journeys were not executed and are not claimed as PASS.

---

## 19. CodeRabbit Review Results — **PASS (PR #2 Reviewed & 4/4 Fixed)**
- `.coderabbit.yaml` added; PR #2 review completed (`SUCCESS`) with **0 Critical, 0 High, 0 Medium, 4 Minor** findings. All 4 findings were fixed, verified, and pushed (`b27e36b`), with a follow-up review triggered for the latest stabilization commit.

---

## 20. Git Commit Hashes
- `63858084d91ad07323fed6301bf571c960ee6a7e` — Women & Solo Safety Mode (PR #1, merged as `6984f97`)
- `275fc4048f046cbfa0d2f6df2bcb74fa44b619e4` — Rate limiting, Telegram share, Admin audit tab, cron workflow & `.coderabbit.yaml` (PR #2)
- `b27e36b3af734a713293e697a8219d2edcad83e4` — All 4 CodeRabbit PR #2 fixes
- *(Latest Phase 1 Data-Quality & Report commit appended on `feat/women-solo-safety-hardening` — see final response)*

---

## 21. Pull Request Link
- PR #1 (Merged): `https://github.com/shahi1437/staysafe/pull/1`
- PR #2 (Open): `https://github.com/shahi1437/staysafe/pull/2`

---

## 22. Production URLs & Verification Results
| Endpoint | Result | Status |
|---|---|---|
| `GET http://staysafe-bd.runasp.net/` | `HTTP 200` (1522ms) | **PASS** |
| `GET http://staysafe-bd.runasp.net/api/v1/client/search?pageSize=20` | `HTTP 200` (717ms) | **PASS** |
| `GET https://staysafe-bd.runasp.net/` | TLS handshake reset (`ERR_CONNECTION_RESET`) | **FAIL / BLOCKED** |
| `GET https://staysafe-bd.vercel.app/` | `HTTP 200` (263ms) | **PASS** |
| `GET https://staysafe-bd.vercel.app/api/v1/client/search?pageSize=5` | `HTTP 200` (473ms) | **PASS** |
| `GET https://staysafe-4ux1.vercel.app/` | `HTTP 200` (592ms) | **PASS** |

---

## 23. Remaining Blockers
1. **MonsterASP Dashboard Access:** Needed to back up `/wwwroot`, upload `publish-staysafe-api-release.zip`, add `Safety__CronSecret`, and restart IIS.
2. **MonsterASP SSL/TLS Certificate:** FreeSite requires support activation for `staysafe-bd.runasp.net` before switching Vercel rewrites to `https://` and setting `STAYSPACE_API_BASE_URL` in GitHub Secrets.
3. **Browser E2E Automation:** Requires enabling Chrome remote debugging (`chrome://inspect/#remote-debugging`) or installing Playwright browsers.
4. **Optional Brevo SMTP / VAPID:** Required only when enabling live external email/push alerts.

---

## 24. Manual Actions Required (Owner)
1. Back up `/wwwroot` in MonsterASP File Manager, upload & extract `C:\Users\hafij\OneDrive\Desktop\Stay_Safe\publish-staysafe-api-release.zip` into `/wwwroot`, add `Safety__CronSecret`, and restart the site.
2. Request MonsterASP Support to activate SSL/HTTPS on `staysafe-bd.runasp.net`.
3. Confirm whether to correct suspicious DB record `888e6940-acd7-452b-ab41-534a6e069878` (`Dhanmondid` / `Ashulia` / `Tangail`) and deduplicate seed listing images.
4. Rotate previously exposed credentials (Supabase password, JWT key, SSLCommerz Store Password, Gemini API key) when ready.

---

## 25. Final Phase 1 Acceptance Checklist
| Criterion | Status |
|---|---|
| 1. Full repository, DB & live production audit | **PASS** |
| 2. All in-scope P1/P2 bugs fixed | **PASS** |
| 3. Existing working functionality preserved | **PASS** |
| 4. Backend Release build passes | **PASS** |
| 5. Backend regression tests pass (88/88) | **PASS** |
| 6. Client lint & build pass | **PASS** |
| 7. Admin lint & build pass | **PASS** |
| 8. Listing & search work with correct API data | **PASS** |
| 9. Property CRUD & RoomCount persistence verified | **PASS** |
| 10. Database persistence & integrity verified | **PASS** |
| 11. Admin authorization verified | **PASS** |
| 12. CodeRabbit review completed & findings fixed | **PASS** |
| 13. GitHub Actions CI passes | **PASS** |
| 14. Production deployment of new Release artifact & HTTPS | **BLOCKED** (MonsterASP dashboard & SSL activation) |
| 15. Automated Browser E2E suite | **BLOCKED / NOT TESTED** (Chrome debugging / Playwright unavailable) |
| 16. Zero new Critical or High security findings | **PASS** |
