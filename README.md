# Hotel Meal Wallet

Closed-loop meal credit (SAR) for hotel guests. Reception issues a pass with a **static QR code**; the guest shows it (phone or saved image) and the restaurant cashier scans it in the browser. The central ledger deducts atomically, so there is no double-spending. Accounting invoices the client companies and pays the restaurants from the same ledger.

Stack: Next.js 14 (App Router) · Prisma + PostgreSQL (Supabase) · jose · html5-qrcode · Tailwind.

## Who can do what
| Role | Pages |
|---|---|
| **Administrator** | everything, including restaurants, companies, staff accounts and the audit log |
| **Accountant** | Accounting: overview, ledger, statements, invoices, restaurant payouts |
| **Reception** | Reception: issue passes, top up, extend, stop/resume/cancel cards, replace QR |
| **Restaurant cashier** | `/cashier`: charge, undo (10 min), full history with filters, payments received |

Sign in at `/login`. The built-in account **`owner`** uses `HOTEL_ADMIN_PASSWORD` and is always an administrator. Create named accounts in Administration → Staff accounts. Every change is written to the audit log with the person's name.

## Cards
- **Defaults**: 75 SAR, 7 days, both adjustable per card (quick buttons 15/30/45/60 SAR and 1/3/7/14/30 days).
- **Stop / Resume**: temporary, the balance is kept. **Cancel**: permanent, the balance is voided.
- **Replace QR**: the old QR is rejected at once.
- **Disabling a company**: choose to keep its cards working (only block new cards) or stop all of them; enabling can resume the ones that disabling stopped.
- **Restaurant charges can only be cancelled by the restaurant cashier** (10 minutes). A cancelled charge stays one record, marked "Cancelled", on both the cashier and the hotel side.

## Accounting
Overview (KPIs, daily chart, top restaurants/companies) · Ledger (filter/search/export every transaction) · Statements (company or restaurant, printable, CSV) · Invoices (numbered `INV-00001`, VAT, mark paid, void, printable) · Payouts (balances, payment history, numbered `PAY-00001` vouchers). Set `HOTEL_ADDRESS` and `HOTEL_VAT_NUMBER` to print them on documents.

## Setup
1. Supabase project → copy the pooled (6543) and session (5432) connection strings.
2. Run the SQL files in `prisma/migrations` (or the `update-*-parts.sql` files) in the Supabase SQL Editor.
3. Vercel → import the repo → add the variables from `.env.example`.
4. Sign in as `owner`, then add companies, restaurants and staff.

## Notes
- Failed-login throttling is stored in the database. `GET /api/health` is for uptime monitors. The expiry cron is `GET /api/cron/expire-passes` with `Authorization: Bearer $CRON_SECRET` (daily in `vercel.json`).
- All database transactions use `maxWait 10s / timeout 20s`; never call the global Prisma client from inside a `$transaction` (the pooler allows one connection).
- The QR is static: a screenshot works while the pass is active. Use *Replace QR* if one leaks.
