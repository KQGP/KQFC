import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { cashierGuard } from '@/lib/auth';
import { D, fmt } from '@/lib/money';
export const dynamic = 'force-dynamic';
const UNDO_MINUTES = 10;

export async function GET() {
  const g = await cashierGuard(); if (g.res) return g.res;
  const OFFSET = 3 * 3600_000; // Riyadh is UTC+3, no DST
  const start = new Date(Math.floor((Date.now() + OFFSET) / 86400_000) * 86400_000 - OFFSET);
  const [rows, reversals] = await Promise.all([
    prisma.transaction.findMany({ where: { restaurantId: g.r.id, type: 'REDEMPTION', createdAt: { gte: start } }, include: { wallet: true, reversedBy: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.transaction.aggregate({ where: { restaurantId: g.r.id, type: 'REVERSAL', createdAt: { gte: start } }, _sum: { amount: true } })
  ]);
  const gross = rows.filter((x) => x.status === 'APPROVED').reduce((s, x) => s.plus(x.amount), D(0));
  return NextResponse.json({
    payable: fmt(g.r.payableBalance), todayTotal: fmt(gross.minus(reversals._sum.amount ?? 0)),
    rows: rows.map((x) => ({
      id: x.id, at: x.createdAt, guest: x.wallet.guestName, amount: fmt(x.amount), status: x.status, reason: x.declineReason, reversed: !!x.reversedBy,
      canUndo: x.status === 'APPROVED' && !x.reversedBy && Date.now() - x.createdAt.getTime() <= UNDO_MINUTES * 60_000
    }))
  });
}
