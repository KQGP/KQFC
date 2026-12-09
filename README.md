# Hotel Meal Wallet

Closed-loop meal credits (SAR) for hotel guests. Reception issues a pass → guest adds it to Apple/Google Wallet → restaurant cashier scans the QR on a phone browser → the central ledger deducts atomically. No money changes hands at the counter; month-end reports drive invoices (to client companies) and payouts (to restaurants).

Stack: Next.js 14 (App Router) · Prisma/PostgreSQL · `passkit-generator` · Google Wallet REST/JWT · `jose` · `html5-qrcode`.

## 1. Run locally

```bash
npm install
cp .env.example .env          # fill in values (see below)
npx prisma migrate deploy     # applies prisma/migrations/0001_init (incl. CHECK constraints + append-only audit trigger)
npm run db:seed               # prints a demo Company ID and Restaurant ID (cashier PIN 1234)
npm run dev
```

Wallets and cameras need **public HTTPS**. For local testing use a tunnel (`cloudflared tunnel --url http://localhost:3000`) and set `APP_URL` to the tunnel URL.

| URL | Who | Auth |
|---|---|---|
| `/hotel` | Reception | `/login` page, password = `HOTEL_ADMIN_PASSWORD` (optional 30-day "keep me signed in") |
| `/erp/reports` | Accounting | same |
| `/cashier` | Restaurant | Restaurant ID + 4-digit PIN |
| `/pass/<token>` | Guest | none (the signed token is the credential) |

Core secrets: `JWT_SECRET` (`openssl rand -hex 32`), `HOTEL_ADMIN_PASSWORD`, `CRON_SECRET`, `APP_URL`, `HOTEL_NAME`.

## 2. Apple Wallet

Requires an Apple Developer Program account.

1. **Identifiers → Pass Type IDs** → register e.g. `pass.com.yourhotel.mealcard` → `APPLE_PASS_TYPE_ID`. Your Team ID (Membership page) → `APPLE_TEAM_ID`.
2. Open that Pass Type ID → **Create Certificate**. Upload a CSR made in Keychain Access (Certificate Assistant → *Request a Certificate from a CA*, saved to disk). Download the `.cer`, double-click to install in Keychain.
3. In Keychain → My Certificates, right-click the *Pass Type ID* cert → **Export** as `.p12` with a password → `APPLE_P12_PASSWORD`.
4. `base64 -w0 PassTypeCert.p12` (macOS: `base64 -i PassTypeCert.p12`) → `APPLE_P12_CERT_BASE64`.
5. Download **Apple WWDR G4** from <https://www.apple.com/certificateauthority/>, convert to PEM: `openssl x509 -inform der -in AppleWWDRCAG4.cer -out wwdr.pem`, then `base64 -w0 wwdr.pem` → `APPLE_WWDR_PEM_BASE64`.
6. Replace the placeholder images in `passmodel/hotel.pass/` with your own (`icon` 29/58/87 px, `logo` ≈160×50 / 320×100).
7. Live balance updates: the pass embeds `webServiceURL = APP_URL/api/wallet/apns-webhook`. Apple registers the device there (we store `push_token`); after each redemption the server sends an empty APNs push with the same `.p12`, the phone re-fetches the pass and shows the "Meal balance is now …" lock-screen message. This needs a real device and HTTPS - it does not work on the simulator.

## 3. Google Wallet

1. Create an issuer at <https://pay.google.com/business/console> → copy the **Issuer ID** → `GOOGLE_WALLET_ISSUER_ID`.
2. In Google Cloud: enable the **Google Wallet API**, create a **service account**, create a JSON key.
3. In the Wallet console → **Users** → invite the service account's email as a *Developer*/Admin.
4. Put the JSON key on one line in `GOOGLE_SERVICE_ACCOUNT_JSON` (`jq -c . key.json`).
5. New issuers start in **demo mode**: only test accounts you list in the console can save passes. Request production access when ready.
6. The pass class is created automatically from the Save JWT. Balance refresh uses `PATCH genericObject/{id}` after each redemption (a 404 just means the guest hasn't saved the pass yet).

## 4. Cron (auto-expiry)

`GET /api/cron/expire-passes` with header `Authorization: Bearer $CRON_SECRET`. `vercel.json` already schedules it every 10 minutes on Vercel (Vercel injects the header from the `CRON_SECRET` env var). Elsewhere, use system cron:
`*/10 * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-domain.com/api/cron/expire-passes`

## 5. Setup data

Create companies from `/hotel` data via `POST /api/companies` (Basic auth) or SQL. Restaurants: insert with a bcrypt-hashed PIN (see `prisma/seed.ts`). `credit_limit` > 0 caps a company's total outstanding (unspent, active) credit; 0 = unlimited.

## 6. How double-spend is prevented

`POST /api/redeem` runs one DB transaction: `SELECT … FOR UPDATE` on the wallet row → idempotency lookup (after the lock, so concurrent duplicates serialize) → validation (signature, status, expiry, balance) → wallet debit + restaurant `payable_balance` credit + `transactions` insert → commit → async wallet pushes. `current_balance >= 0` is also a DB `CHECK`. The cashier app generates one idempotency key per scan attempt and reuses it if the scanner fires twice, so a double scan charges once. The `transactions` table is append-only (trigger).

## 7. Known limits / next steps

- **Static QR**: the QR encodes the signed pass token, so a screenshot works as long as the pass is active and funded (same as a paper stamp book). If fraud matters, add a rotating code (short-lived signed token minted by the wallet page) and cap per-scan amounts.
- Cashier brute-force throttling is in-memory; use Redis if you run several instances.
- PDF export uses the browser print dialog (Save as PDF). Swap in a server-side renderer if you need emailed PDFs.
- No "settle restaurant" action yet: `payable_balance` only grows. Add a settlement table/endpoint that records a payout and decrements it.
- Add Arabic-Indic digits, a custom logo, and a PNG-based Apple `logo`/`icon` set before launch.

## 8. Deploy on Vercel + Supabase (short version)
1. Supabase: new project, copy the pooled (6543) and session/direct (5432) connection strings into `DATABASE_URL` / `DIRECT_URL`.
2. Locally: `npx prisma migrate deploy && npm run db:seed` (runs both migrations, including RLS).
3. Vercel: import the repo, add every variable from `.env.example`, deploy, then set `APP_URL` to the final HTTPS domain and redeploy.
4. Vercel Hobby only allows daily cron jobs; `vercel.json` is set to daily. Use Pro for more frequent runs.

## 9. Admin page, records and payouts
- `/admin` (same Basic-auth password as `/hotel`): add restaurants (name, sign-in ID, password), reset passwords, record payouts (reduces what the hotel owes), add/edit client companies and credit limits.
- `/hotel`: click any record to see its guest QR, the cashier scan code, history, top-up, extend and revoke. "All records" shows expired and revoked passes too.
- After upgrading an existing database, run `update.sql` once in the Supabase SQL Editor (safe to repeat).
