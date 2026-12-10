# Women & Solo Safety Mode — Migration & Cron Setup Guide

## 1. Apply Additive PostgreSQL Migration (Supabase)
1. Take a Supabase backup or snapshot first.
2. Execute `docs/migrations/20261210_women_solo_safety.sql` in the Supabase SQL Editor (or `psql`).
   - All statements are strictly additive (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ENABLE ROW LEVEL SECURITY`).
   - Zero existing tables or records are modified or deleted.

## 2. Configure Independent Cron Secret (Never Reuse `Jwt:Key`)
Generate a random 32+ character secret and set it in MonsterASP/IIS environment variables and GitHub Actions Secrets:
- MonsterASP / IIS env var: `Safety__CronSecret` (or `SAFETY_CRON_SECRET`)
- Local User Secrets:
  ```powershell
  dotnet user-secrets set "Safety:CronSecret" "<min-32-char-random-secret>" --project src/StaySpace.API
  ```

## 3. GitHub Actions Scheduled Overdue Check-in Cron Example
Because shared IIS app pools on MonsterASP may recycle when idle, schedule an external cron trigger to call `POST /api/v1/system/safety/process-overdue` every 5 minutes (idempotent & atomic):

```yaml
name: StaySpace Safety Overdue Monitor
on:
  schedule:
    - cron: "*/5 * * * *"
  workflow_dispatch:

jobs:
  process-overdue:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger overdue safety check-in escalation
        run: |
          curl --fail-with-body -sS -X POST \
            -H "X-Safety-Cron-Secret: ${{ secrets.SAFETY_CRON_SECRET }}" \
            "${{ secrets.STAYSPACE_API_BASE_URL }}/api/v1/system/safety/process-overdue"
```

## 4. Optional External Notification Channels
- **In-App Notifications:** Always active (uses existing `Notifications` table).
- **Email (SMTP / Brevo):** Optional. Set `Smtp__Host`, `Smtp__Port`, `Smtp__Username`, `Smtp__Password`, `Smtp__FromEmail`. When unset, delivery status is explicitly recorded as `NotConfigured`.
- **Browser Web Push (VAPID):** Optional. Set `WebPush__PublicKey` and `WebPush__PrivateKey`. When unset, delivery status is explicitly recorded as `NotConfigured`.
- **WhatsApp / SMS:** Provided as explicit user-initiated `wa.me` and `sms:` links only; automatic WhatsApp/Telegram bot delivery is not claimed.
