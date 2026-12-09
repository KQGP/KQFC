# Hotel Meal Wallet (Static QR)

Closed-loop meal credits (SAR) for hotel guests. Reception issues a pass (QR contains a signed token). Restaurant cashier scans the QR in the cashier app → central ledger deducts atomically. No money changes hands at the counter; reports drive invoices/payouts.

Stack: Next.js 14 (App Router) · Prisma/PostgreSQL · `jose` · `html5-qrcode`.

## 1. Run locally

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Use a public HTTPS URL for scanning/camera testing (e.g. tunnel) and set `APP_URL`.

| URL | Who | Auth |
|---|---|---|
| `/admin/login` | Staff login | Password = `HOTEL_ADMIN_PASSWORD` (sets cookie) |
| `/hotel` | Reception | Staff session (cookie) |
| `/admin` | Admin | Staff session (cookie) |
| `/erp/reports` | Accounting | Staff session (cookie) |
| `/cashier` | Restaurant | Restaurant ID + PIN (own credentials) |
| `/pass/<token>` | Guest info page | Signed token in URL |

Core env vars: `DATABASE_URL`, `DIRECT_URL`, `APP_URL`, `JWT_SECRET`, `HOTEL_NAME`, `HOTEL_ADMIN_PASSWORD`, `CRON_SECRET`.

Reminder: staff pages no longer use browser Basic popup; sign in at `/admin/login`. Cashiers sign in at `/cashier` with their own Restaurant ID and PIN.

## 2. Cron (auto-expiry)

`GET /api/cron/expire-passes` with header `Authorization: Bearer $CRON_SECRET`. Schedule via Vercel Cron or external cron.

## 3. Key behavior

- **No company credit-limit enforcement** in issuance (companies are not limited). 
- Cashier redemption is atomic with row locking + idempotency key.
- `transactions` is append-only (DB trigger). `settlements` tracks payouts to restaurants.

## 4. Notes

- Static QR means the token QR is the credential (treat like a bearer code). If you need higher security later, move to rotating/one-time scan codes.
- Cashier login brute-force throttle is in-memory (single instance). For multi-instance production, use a shared store.
