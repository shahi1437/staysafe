# StaySafe / StaySpace BD — Credential Rotation & Git History Cleanup Guide

> **IMPORTANT:** Do not paste secrets into issues, pull requests, chat tools, or tracked files. Perform all rotations directly in each provider's dashboard and store new values only in `.NET User Secrets` (local), MonsterASP/IIS environment variables (backend production), or Vercel project environment variables (frontend).

## 1. Mandatory Credential Rotation Checklist

Because `src/StaySpace.API/appsettings.json` previously contained credentials in Git history, rotate all four credentials immediately:

1. **Supabase PostgreSQL Password**
   - Supabase Dashboard -> Project Settings -> Database -> Reset database password.
   - Update local User Secrets:
     ```powershell
     dotnet user-secrets set "ConnectionStrings:PostgreSqlConnection" "<new-connection-string>" --project src/StaySpace.API
     ```
   - Update MonsterASP / IIS production environment variable: `ConnectionStrings__PostgreSqlConnection`.
   - Verify connectivity with a read-only `SELECT 1` query.

2. **JWT Signing Key (`Jwt:Key`)**
   - Generate a new cryptographically random secret (at least 64 bytes / 64+ chars):
     ```powershell
     [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
     ```
   - Store locally via:
     ```powershell
     dotnet user-secrets set "Jwt:Key" "<new-jwt-key>" --project src/StaySpace.API
     ```
   - Set `Jwt__Key` (or `JWT_KEY`) on MonsterASP / IIS. Rotating this key invalidates all previously issued JWT tokens.

3. **Independent Payment Webhook Secret (`PaymentGateway:WebhookSecret`)**
   - Generate a separate cryptographically random secret (never reuse `Jwt:Key`):
     ```powershell
     dotnet user-secrets set "PaymentGateway:WebhookSecret" "<new-webhook-secret>" --project src/StaySpace.API
     ```
   - Set `PaymentGateway__WebhookSecret` (or `PAYMENT_WEBHOOK_SECRET`) on MonsterASP / IIS.

4. **SSLCommerz Sandbox Store Password (`SslCommerz:StorePassword`)**
   - Rotate or regenerate Sandbox credentials in the SSLCommerz Sandbox Merchant portal (keep `SslCommerz:IsSandbox = true`; never switch to Live mode without explicit approval).
   - Store locally via `dotnet user-secrets set "SslCommerz:StoreId"` and `"SslCommerz:StorePassword"`.
   - Set `SslCommerz__StoreId` / `SslCommerz__StorePassword` (or `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD`) on MonsterASP / IIS.

5. **Gemini API Key (`AiAssistant:GeminiApiKey`)**
   - Revoke any previously exposed key in Google AI Studio / Google Cloud Console and issue a new restricted key if hybrid AI mode is enabled.
   - Store via `dotnet user-secrets set "AiAssistant:GeminiApiKey"` locally and `AiAssistant__GeminiApiKey` (or `GEMINI_API_KEY`) in production.

## 2. Git History Cleanup Procedure (Execute ONLY After Rotation & Owner Approval)

Do **not** rewrite history or force-push until all credentials above have been rotated and the repository owner explicitly approves force-pushing.

1. Verify the backup bundle exists and is valid:
   ```powershell
   git bundle verify ..\staysafe-backup-20261210-005020.bundle
   ```
2. Create a fresh mirror clone outside your working directory:
   ```powershell
   git clone --mirror https://github.com/shahi1437/staysafe.git staysafe-clean.git
   cd staysafe-clean.git
   ```
3. Use `git filter-repo` with a `replacements.txt` file containing each old leaked secret mapped to `***REMOVED***`:
   ```powershell
   git filter-repo --replace-text ..\replacements.txt
   ```
4. Verify no old secret remains in any commit (`git log -S "<old-secret>"`).
5. Push rewritten refs with explicit owner approval (`git push --force --all` and `git push --force --tags`) and ask GitHub Support to clear cached views/PR diffs if needed.
6. Delete `replacements.txt` and `staysafe-clean.git`, and re-clone fresh working copies.
