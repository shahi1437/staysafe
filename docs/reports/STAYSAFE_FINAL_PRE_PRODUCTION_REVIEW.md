# STAYSAFE — FINAL PRE-PRODUCTION REVIEW

- **Date:** 2026-12-10 (Asia/Dhaka UTC+6)
- **Branch / PR:** `feat/master-roadmap-completion` — PR #4 → `chore/security-baseline-20261210-005020`
- **Review baseline commit:** `4416eb2`
- **Reviewer:** Independent local review (CodeRabbit quota exhausted — see §11)
- **Deployment performed:** None (no MonsterASP / Vercel deploy, no production DB writes, no migrations)

Status legend: **PASS** · **FIXED & RETESTED** · **BLOCKED** · **NOT TESTED**

---

## 1. Review Scope

**Recently added:** Area SEO (sitemap/robots/area HTML), Open Graph share cards, PDF personal data export, embeddable listing widget, PWA/offline (service worker + IndexedDB), Admin CSV/XLSX export, shared `StatusState` UI, xUnit project, npm dependencies, secret hygiene.

**Existing:** JWT auth & role policies, CORS, rate limiting, property listings/search, booking concurrency, Women & Solo Safety, Digital Agreement & QR, Police verification, SignalR chat, deposit ledger & disputes, notifications, Admin trust operations, static file / KYC document exposure, database initialization guards.

Files reviewed directly: `Program.cs`, `ChatHub.cs`, `PublicSeoAndWidgetController.cs`, `RoadmapController.cs`, `AdminRoadmapController.cs`, `GrowthAndPrivacyService.cs`, `SpreadsheetExportHelper.cs`, `DepositDisputeService.cs`, `ChatAndDepositsPage.tsx`, plus all B1–B7 frontend files. Existing feature behaviour is additionally covered by the 124-check regression suite.

## 2. Total Bugs Identified: **5** (0 Critical, 2 High, 2 Medium, 1 Low)

## 3. Bugs Fixed

| # | Severity | Area | Issue & Root Cause | Fix | Status |
|---|---|---|---|---|---|
| 1 | **High** | SignalR Chat | `ChatHub` is `[Authorize]`, but the JWT bearer handler only read the `Authorization` header. Browsers cannot send headers on WebSocket/SSE upgrades, so every real-time connection would be rejected with 401 (chat silently fell back to REST only). | Added `JwtBearerEvents.OnMessageReceived` reading `access_token` **only** for paths under `/hubs/chat` (standard ASP.NET Core SignalR pattern; token still fully validated). | **FIXED & RETESTED** |
| 2 | **High** | Admin XLSX Export | Cell text containing XML 1.0–illegal control characters (e.g. `\u0000`, `\u0007`, `\u001F` from pasted listing text) was written verbatim. `SecurityElement.Escape` does not remove them, producing a corrupt workbook that Excel refuses to open. | Added `SpreadsheetExportHelper.StripIllegalXmlChars` applied to every cell and the sheet name. New xUnit test parses the output with `XDocument.Parse`. | **FIXED & RETESTED** |
| 3 | Medium | Widget CORS | Widget endpoints set `Access-Control-Allow-Origin: *` manually inside the action while the global credentialed policy also ran. Result: CORS preflight (`OPTIONS`) from partner sites was not handled by a widget policy, and responses to allowed origins could carry `ACAO: *` together with `Access-Control-Allow-Credentials: true` (invalid combination). | Added dedicated `PublicWidgetCors` policy (any origin, `GET` only, **no credentials**) applied via `[EnableCors]` to `widget/listings` and `widget/embed.js`; removed manual header writes. Private APIs keep the restricted credentialed policy. | **FIXED & RETESTED** |
| 4 | Medium | Widget XSS (defence-in-depth) | `embed.js` assigned `data-api-base`, `item.listingUrl` and `attributionUrl` directly to `fetch`/`href`. A `javascript:` URL from a tampered page attribute or proxied response would execute on click. | Added `safeHttpUrl()` guard allowing only `http(s)://` URLs, with safe fallbacks. Still no `innerHTML` anywhere. | **FIXED & RETESTED** |
| 5 | Low | Client Chat/Deposits page | (a) Routes `/portal/*/deposits` always opened the **Chat** tab. (b) `loadAll` depended on `activeConvId`, so selecting a conversation re-fetched conversations, deposits and visits every time (3 redundant API calls per click). | Tab now derived from the route; `loadAll` has no state dependency and uses a functional `setActiveConvId`. | **FIXED & RETESTED** |

## 4. Files Changed

- `src/StaySpace.API/Program.cs` — SignalR query-token handler, `PublicWidgetCors` policy
- `src/StaySpace.API/Controllers/Public/PublicSeoAndWidgetController.cs` — `[EnableCors("PublicWidgetCors")]`, `safeHttpUrl` in `embed.js`, removed manual ACAO headers
- `src/StaySpace.Infrastructure/Services/SpreadsheetExportHelper.cs` — `StripIllegalXmlChars`
- `StaySpace.Client/src/features/roadmap/ChatAndDepositsPage.tsx` — route-driven tab, removed redundant reloads
- `tests/StaySpace.UnitTests/TrustAndRoadmapUnitTests.cs` — new XLSX control-char test, stronger `embed.js` assertions
- `docs/reports/STAYSAFE_FINAL_PRE_PRODUCTION_REVIEW.md` — this report

Preserved and **not** staged: `StaySpace.Client/.gitignore`, `StaySpace.Admin/.gitignore`, `src/StaySpace.API/appsettings.json`.

## 5. Security Findings

| Area | Result | Status |
|---|---|---|
| JWT | Issuer, audience, signing key, lifetime validated; `ClockSkew = 0`; startup fails if key missing/<32 chars. Query-string token accepted **only** for `/hubs/chat`. | PASS |
| Role permissions | Admin controllers class-level `[Authorize(Roles="SuperAdmin")]`; client endpoints role-scoped; account deletion excludes SuperAdmin. | PASS |
| IDOR | Chat (ownership check before group join), deposits, agreements, visits, KYC documents enforce owner/participant checks — covered by `Roadmap-02`, `Phase2-05`, `SecReg-01/02`, `Vacate-01d`. | PASS |
| SQL injection | All data access via EF Core LINQ (parameterised); no raw SQL in reviewed paths. | PASS |
| XSS | Server HTML uses `WebUtility.HtmlEncode`; `embed.js` uses `textContent` only + URL scheme guard. | FIXED & RETESTED (#4) |
| CSRF | API uses bearer tokens in headers (not cookies); not applicable. | PASS |
| CORS | Private API restricted to approved HTTPS origins with credentials; widget isolated in no-credential policy. Verified: 3rd-party origin gets **no** ACAO on `/client/search`. | FIXED & RETESTED (#3) |
| Rate limiting | `SafetyPublicShare`, `SafetySos`, `AgreementVerify`, `AgreementOtp`, `PublicWidget` policies active. | PASS |
| File uploads / private docs | Only `wwwroot/uploads/properties` served statically; KYC under `App_Data/private-uploads`, served via authorised endpoints. | PASS |
| Public data exposure | OG cards, widget, SEO HTML contain no owner email/phone/holding number (asserted in tests). | PASS |
| Payments / webhooks | HMAC verification, independent webhook secret (no JWT fallback), simulated checkout denied outside Dev/Testing, SSLCommerz sandbox + server-side validation, idempotency — `Security-05`, `SecReg-03a–d/04/06a–c`, `Payment-02b`. | PASS |
| Secret leakage | 0 tracked `.env`, 0 secrets in `appsettings.json`, 0 pattern hits in tracked files; 5 historical commits touched `appsettings.json` (rotation plan in `STAYSAFE_PHASE_01_02_FINAL_COMPLETION_REPORT.md`). No rotation or history rewrite performed. | PASS (history: owner action) |
| DB initialization | Auto-DDL and demo seeding hard-blocked outside Development/Testing. | PASS |

## 6. Backend Test Results (executed, `.NET 8.0.34`, isolated SQLite/InMemory databases — no Supabase writes)

| Suite | Result | Status |
|---|---|---|
| Release build `StaySpace.sln` | 0 errors, 0 warnings | PASS |
| `StaySpace.Tests` (custom executable) | **124 / 124** | PASS |
| `StaySpace.UnitTests` (xUnit, `dotnet test`) | **14 / 14** (13 previous + 1 new) | PASS |

## 7. Client / Admin Build Results

| App | oxlint | `tsc -b` + Vite production build | Status |
|---|---|---|---|
| Client | 0 errors (86 pre-existing warnings) | Success | PASS |
| Admin | 0 errors (4 pre-existing warnings) | Success | PASS |

## 8. npm Audit Results

| App | info | low | moderate | high | critical | Status |
|---|---|---|---|---|---|---|
| Client | 0 | 0 | 0 | 0 | 0 | PASS |
| Admin | 0 | 0 | 0 | 0 | 0 | PASS |

No dependency changes were required.

## 9. Browser E2E Results

Playwright is not installed in either app (`@playwright/test` absent) and Chrome remote debugging was previously unavailable in this environment. Installing a browser automation stack was not done to avoid adding unreviewed dev dependencies.

| Workflow | Status |
|---|---|
| Registration / Login | NOT TESTED (browser) — covered by `Auth-01`, `Phase0-01a/b` |
| Property creation & search | NOT TESTED (browser) — API search verified live (HTTP 200) |
| PDF export | NOT TESTED (browser) — `%PDF` verified in both suites |
| Listing widget | NOT TESTED (browser) — HTTP + CORS + JS content verified live |
| SEO metadata | NOT TESTED (browser) — server HTML/canonical verified live |
| PWA offline | NOT TESTED |
| Admin export | NOT TESTED (browser) — XLSX reopened & parsed in tests |
| Agreement & QR | NOT TESTED (browser) — `Phase2-02…11` |
| Safety workflow | NOT TESTED (browser) — `Safety-*` checks |
| Chat & deposit | NOT TESTED (browser) — SignalR handshake with a **valid** token not exercised (no credentials used); unauthenticated/invalid token correctly returns 401 |

## 10. Regression & Live Local Verification (`http://localhost:5000`, live Supabase read-only)

| Check | Result | Status |
|---|---|---|
| Widget `GET` from third-party origin | 200, `ACAO: *`, no credentials header | FIXED & RETESTED |
| Widget CORS preflight | 204, `ACAO: *`, `Allow-Methods: GET` | FIXED & RETESTED |
| `/client/search` from third-party origin | 200, **no** ACAO (blocked by browser) | PASS |
| `/client/search` from `http://localhost:5173` | 200, ACAO echoed, credentials true | PASS |
| `embed.js` | 200, `safeHttpUrl` present, no `innerHTML` | FIXED & RETESTED |
| `/hubs/chat/negotiate` no token / invalid token | 401 / 401 | PASS |
| `sitemap.xml`, `area/dhanmondi/html` | 200 / 200 | PASS |
| Client `:5173`, Admin `:5174` | 200 / 200 | PASS |

## 11. Git Commit & PR Status

- Fixes committed to `feat/master-roadmap-completion` and pushed to PR #4 (no merge, no force-push).
- GitHub CI on `4416eb2`: 4/4 jobs passed; CI re-runs on the new commit (see final response for result).
- **CodeRabbit:** BLOCKED — bot replied *"Review limit reached … Fair Usage Limits Policy"*. No CodeRabbit approval is claimed; this independent review substitutes for it.

## 12. Remaining Blockers

1. **CodeRabbit review** — BLOCKED (quota).
2. **Browser E2E** — NOT TESTED (no Playwright / DevTools).
3. **MonsterASP HTTPS (port 443)** — BLOCKED (host-side TLS activation).
4. **Brevo SMTP / VAPID credentials** — BLOCKED (live email/push delivery unverified).
5. **Historical credential rotation** — owner decision (plan documented; nothing rotated).
6. The deployment ZIP produced earlier (`staysafe-api-final-release-4416eb2-20261210.zip`) **predates these fixes** and must be regenerated from the new commit before deployment.

## 13. Production Deployment Readiness

**Code quality: ready for staging/HTTP deployment** — no open Critical or High defects, all automated suites green, 0 dependency vulnerabilities.

**Not declared fully production-ready**, because:
- Critical user workflows (login, booking, payment sandbox, agreement signing, SOS, chat over WebSocket) have **not** been exercised in a real browser.
- The API is reachable only over HTTP until MonsterASP enables TLS; JWTs and personal data would travel unencrypted.

Recommended gate before go-live: regenerate the release ZIP from the new commit, deploy, then perform a manual browser smoke test of the workflows in §9 on the deployed site.
