import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fmt } from '@/lib/money';
import { guard } from '@/lib/auth';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await guard(['ADMIN', 'STAFF']); if (g.res) return g.res;
  try {
    const id = new URL(req.url).searchParams.get('id') ?? '';
    const w = await prisma.guestWallet.findUnique({ where: { id }, include: { company: true, transactions: { orderBy: { createdAt: 'desc' }, take: 100, include: { restaurant: true, reversedBy: true } } } });
    if (!w) return NextResponse.json({ error: 'not found' }, { status: 404 });
    return NextResponse.json({
      url: `${process.env.APP_URL}/pass/${w.passToken}`,
      wallet: { id: w.id, token: w.passToken, guestName: w.guestName, roomOrRef: w.roomOrRef, company: w.company.name, balance: fmt(w.currentBalance), initial: fmt(w.initialBalance), status: w.status === 'ACTIVE' && w.expiresAt.getTime() <= Date.now() ? 'EXPIRED' : w.status, expiresAt: w.expiresAt, qrVersion: w.qrVersion },
      transactions: w.transactions.map((x) => ({ id: x.id, at: x.createdAt, type: x.type, amount: fmt(x.amount), status: x.status, restaurant: x.restaurant?.name ?? null, reason: x.declineReason, actor: x.actor, reversed: !!x.reversedBy }))
    });
  } catch { return NextResponse.json({ error: 'not found' }, { status: 404 }); }
}
