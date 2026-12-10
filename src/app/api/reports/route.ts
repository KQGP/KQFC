import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { guard } from '@/lib/auth';
export const dynamic = 'force-dynamic';

const csvCell = (v: unknown) => { const s = v instanceof Date ? v.toISOString() : String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCsv = (rows: Record<string, unknown>[]) => rows.length ? [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(csvCell).join(','))].join('\n') : '';
const num = (v: unknown) => Number(v ?? 0).toFixed(2);

export async function GET(req: Request) {
  const g = await guard(['ADMIN', 'ACCOUNTANT']); if (g.res) return g.res;
  const u = new URL(req.url);
  const type = u.searchParams.get('type') ?? 'companies';
  const from = new Date((u.searchParams.get('from') ?? '1970-01-01') + 'T00:00:00+03:00');
  const to = new Date((u.searchParams.get('to') ?? '2999-12-31') + 'T23:59:59.999+03:00');
  const format = u.searchParams.get('format') ?? 'json';

  let data: any;
  let csvRows: Record<string, unknown>[];

  if (type === 'companies') {
    const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT c.name AS company,
        (SELECT COUNT(*) FROM guest_wallets w WHERE w.company_id = c.id AND w.created_at BETWEEN ${from} AND ${to})::int AS passes_issued,
        COALESCE((SELECT SUM(t.amount) FROM transactions t JOIN guest_wallets w ON w.id = t.wallet_id WHERE w.company_id = c.id AND t.type = 'ISSUANCE' AND t.status = 'APPROVED' AND t.created_at BETWEEN ${from} AND ${to}), 0) AS credits_issued,
        COALESCE((SELECT SUM(CASE WHEN t.type = 'REVERSAL' THEN -t.amount ELSE t.amount END) FROM transactions t JOIN guest_wallets w ON w.id = t.wallet_id WHERE w.company_id = c.id AND t.type IN ('REDEMPTION', 'REVERSAL') AND t.status = 'APPROVED' AND t.created_at BETWEEN ${from} AND ${to}), 0) AS credits_consumed,
        COALESCE((SELECT SUM(t.amount) FROM transactions t JOIN guest_wallets w ON w.id = t.wallet_id WHERE w.company_id = c.id AND t.type = 'EXPIRY_VOID' AND t.status = 'APPROVED' AND t.created_at BETWEEN ${from} AND ${to}), 0) AS expired_unused
      FROM companies c ORDER BY c.name`);
    csvRows = rows.map((r) => ({ company: r.company, passes_issued: r.passes_issued, credits_issued_sar: num(r.credits_issued), credits_consumed_sar: num(r.credits_consumed), expired_unused_sar: num(r.expired_unused) }));
    data = { rows: csvRows };
  } else {
    const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT r.name AS restaurant, t.created_at, w.guest_name, w.room_or_ref,
        CASE WHEN t.type = 'REVERSAL' THEN -t.amount ELSE t.amount END AS amount,
        CASE WHEN t.type = 'REVERSAL' THEN 'Reversal' ELSE 'Meal' END AS kind, t.id AS transaction_id
      FROM transactions t JOIN restaurants r ON r.id = t.restaurant_id JOIN guest_wallets w ON w.id = t.wallet_id
      WHERE t.type IN ('REDEMPTION', 'REVERSAL') AND t.status = 'APPROVED' AND t.created_at BETWEEN ${from} AND ${to}
      ORDER BY r.name, t.created_at`);
    const rest = await prisma.restaurant.findMany({ orderBy: { name: 'asc' } });
    const paid = await prisma.settlement.groupBy({ by: ['restaurantId'], where: { createdAt: { gte: from, lte: to } }, _sum: { amount: true } });
    const summary = rest.map((r) => ({
      restaurant: r.name,
      period_total_sar: num(rows.filter((x) => x.restaurant === r.name).reduce((s, x) => s + Number(x.amount), 0)),
      paid_out_in_period_sar: num(paid.find((p) => p.restaurantId === r.id)?._sum.amount),
      still_owed_sar: num(r.payableBalance)
    }));
    csvRows = rows.map((r) => ({ restaurant: r.restaurant, date: r.created_at, type: r.kind, guest: r.guest_name, room_or_ref: r.room_or_ref, amount_sar: num(r.amount), transaction_id: r.transaction_id }));
    data = { summary, rows: csvRows };
  }

  if (format === 'csv') {
    return new NextResponse('\uFEFF' + toCsv(csvRows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${type}-${from.toISOString().slice(0, 10)}.csv"` } });
  }
  return NextResponse.json(data);
}
