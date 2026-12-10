# STAYSAFE — MASTER ROADMAP PROGRESS LEDGER

Updated: 2026-12-10 (Asia/Dhaka UTC+6)
Branch: `feat/master-roadmap-completion` (PR #4 → `chore/security-baseline-20261210-005020`)

| Area | Feature | Status |
|---|---|---|
| Baseline | Auth, Roles, Properties, Search, Bookings, Ads, Refunds, SSLCommerz Sandbox | **DEPLOYED & VERIFIED** (HTTP live + 88 baseline tests) |
| A. Safety & Trust | Women & Solo Safety Mode (Profile, Search, Contacts, Timer+Cancel, SOS, Share Link, Cron, Admin) | **IMPLEMENTED & TESTED** (DB migrated, PR #1 merged, PR #2/#3/#4) |
| A. Safety & Trust | Digital Rental Agreement + QuestPDF + QRCoder + Email OTP + Property Police Verification | **IMPLEMENTED & TESTED** (DB migrated, 19 tests PASS, PR #3/#4) |
| B. Chat & Deposits | SignalR Real-Time Chat (Owner ↔ Seeker/Tenant + BD Phone Masking + Response Badge) | **IMPLEMENTED & TESTED** (DB migrated, SignalR `/hubs/chat`, tests PASS) |
| B. Chat & Deposits | Security Deposit Ledger, Immutable Entries, Disputes & Admin Mediation (Non-Escrow) | **IMPLEMENTED & TESTED** (DB migrated, Client + Admin UI, tests PASS) |
| B. Notifications | In-App Notifications + Web Push VAPID Subscription Store | **IMPLEMENTED & TESTED** (External Brevo SMTP/VAPID creds: **BLOCKED / NOT VERIFIED**) |
| C. Data-Driven | Scam Detection Review Queue (Duplicate Image, Low-Rent Anomaly, Keywords — Manual Review Only) | **IMPLEMENTED & TESTED** (Admin Trust Ops UI + tests PASS) |
| C. Data-Driven | Area-Based Median Rental Index (BDT, Min Sample Threshold, Zero PII) | **IMPLEMENTED & TESTED** (Live Supabase API + Client Insights UI) |
| C. Data-Driven | Opt-In Roommate Matching (0–100 Transparent Score, Privacy Preserving) | **IMPLEMENTED & TESTED** (DB migrated + Client UI + tests PASS) |
| C. Data-Driven | Commute Distance Estimator (DIU, DU, BUET, NSU, Custom + Fallback) | **IMPLEMENTED & TESTED** (Live Supabase API + Client UI + tests PASS) |
| D. User Experience | Real Cost Calculator, 30% Browser-Only Affordability Calculator, Bangla Voice Search (`bn-BD`) | **IMPLEMENTED & TESTED** (Client `InsightsAndToolsPage`) |
| E. Growth & Trust | Neighborhood Q&A, Visit Scheduler + `.ics`, Tenant Rights Center (BN/EN), JSON Data Export, PII-Anonymized Account Deletion | **IMPLEMENTED & TESTED** (DB migrated + Client UI + tests PASS) |
| F. Admin & Ops | Bulk Property Moderation, Formula-Safe CSV Export, `.coderabbit.yaml`, Safety Cron Workflow | **IMPLEMENTED & TESTED** (Admin UI + tests PASS) |
| F. Upgrades & Infra | `.NET 10` Upgrade | **BLOCKED / NOT VERIFIED** (Held on `.NET 8` until MonsterASP `.NET 10` hosting runtime is confirmed) |
| Deployment | Supabase Additive Migrations (All 3 waves: Safety, Phase 2 Trust, Phase 3–6 Roadmap) | **DEPLOYED & VERIFIED** (50 `public` tables, all RLS enabled) |
| Deployment | Vercel Client (`staysafe-bd`) & Admin (`staysafe-4ux1`) Previews | **DEPLOYED & VERIFIED** (PR previews `SUCCESS`) |
| Deployment | MonsterASP Production `/wwwroot` Binary Upload & HTTPS/TLS Activation | **BLOCKED / NOT VERIFIED** (Release artifact ready; requires MonsterASP dashboard & FreeSite SSL support) |
| QA | Automated Browser E2E (Playwright / Chrome DevTools) | **BLOCKED / NOT VERIFIED** (Playwright CLI & Chrome remote debugging unavailable locally) |
