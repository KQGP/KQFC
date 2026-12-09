import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { cashierFromCookie } from '@/lib/tokens';
import { fmt } from '@/lib/money';
export const dynamic = 'force-dynamic';

export async function GET() {
  const id = await cashierFromCookie(cookies().get('cashier')?.value);
  if (!id) return NextResponse.json({ error: 'no session' }, { status: 401 });
  const OFFSET = 3 * 3600_000; // Riyadh is UTC+3, no DST
  const start = new Date(Math.floor((Date.now() + OFFSET) / 86400_000) * 86400_000 - OFFSET);
  const [r, rows] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id } }),
    prisma.transaction.findMany({ where: { restaurantId: id, type: 'REDEMPTION', createdAt: { gte: start } }, include: { wallet: true }, orderBy: { createdAt: 'desc' }, take: 200 })
  ]);
  const todayTotal = rows.filter((x) => x.status === 'APPROVED').reduce((s, x) => s.plus(x.amount), (await import('@/lib/money')).D(0));
  return NextResponse.json({
    payable: fmt(r?.payableBalance ?? 0), todayTotal: fmt(todayTotal),
    rows: rows.map((x) => ({ id: x.id, at: x.createdAt, guest: x.wallet.guestName, amount: fmt(x.amount), status: x.status, reason: x.declineReason }))
  });
}
