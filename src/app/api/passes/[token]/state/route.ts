import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fmt } from '@/lib/money';
export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: { token: string } }) {
  const w = await prisma.guestWallet.findUnique({ where: { passToken: params.token } });
  if (!w) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const expired = w.status === 'ACTIVE' && w.expiresAt.getTime() <= Date.now();
  return NextResponse.json({ balance: fmt(w.currentBalance), status: expired ? 'EXPIRED' : w.status, expiresAt: w.expiresAt });
}
