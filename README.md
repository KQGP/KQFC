# Hotel Meal Wallet

Closed-loop meal credit (SAR) for hotel guests. Reception issues a pass with a **static QR code**. The guest shows it (on their phone or as a saved image) and the restaurant cashier scans it in the browser. The central ledger deducts atomically, so there is no double-spending. Month-end reports drive company invoices and restaurant payouts.

Stack: Next.js 14 (App Router) · Prisma + PostgreSQL (Supabase) · jose · html5-qrcode · Tailwind.

## Who can do what
| Role | Pages |
|---|---|
| **Administrator** | everything, incl. restaurants, companies, staff accounts, audit log |
| **Accountant** | Reports, Restaurant payouts |
| **Reception (STAFF)** | Reception: issue passes, top up, extend, replace QR, revoke, void charges |
| **Restaurant cashier** | `/cashier` with their own ID + password (undo own charge within 10 minutes) |

Sign in at `/login`. The built-in account **`owner`** uses `HOTEL_ADMIN_PASSWORD` and is always an administrator. Create named accounts in Administration → Staff accounts. Every change is written to the audit log with the person's name.

## Setup
1. Supabase project → copy the pooled (6543) and session (5432) connection strings.
2. Run `update-v2.sql` (or the migrations in `prisma/migrations`) in the Supabase SQL Editor.
3. Vercel → import the repo → add the variables from `.env.example` (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CRON_SECRET`, `HOTEL_NAME`, `HOTEL_ADMIN_PASSWORD`, `APP_URL`).
4. Sign in as `owner`, then add companies, restaurants and staff.

## Key behaviours
- **Redemption** (`POST /api/redeem`): one DB transaction, `SELECT … FOR UPDATE` on the wallet, idempotency key per scan, balance check, restaurant payable credit.
- **Reversal**: undoing a charge adds a linked REVERSAL entry (the original is never edited). Credit returns to the guest if the pass is still active; the restaurant's balance is reduced. Blocked if the restaurant was already paid that amount.
- **Replace QR**: reception can replace a pass's QR. The old QR is rejected immediately ("QR code was replaced").
- **Disable restaurant / reset its password**: signs out all of its devices at once.
- **Login throttling** is stored in the database (5-minute window), for staff and cashier logins.
- **Expiry cron**: `GET /api/cron/expire-passes` with `Authorization: Bearer $CRON_SECRET` (daily in `vercel.json`).
- **Health check**: `GET /api/health`.

## Known limits
- The QR is static: a screenshot works while the pass is active. Use *Replace QR* if one leaks.
- Timestamps in reports use Riyadh time (UTC+3).
- PDF export uses the browser's print dialog.
