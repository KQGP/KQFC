import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { appleConfigured, buildPkpass } from '@/lib/apple';
export const runtime = 'nodejs';

export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!appleConfigured()) return NextResponse.json({ error: 'Apple Wallet is not configured' }, { status: 503 });
  const w = await prisma.guestWallet.findUnique({ where: { passToken: params.token }, include: { company: true } });
  if (!w) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const buf = await buildPkpass(w, w.company.name);
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'application/vnd.apple.pkpass', 'Content-Disposition': 'attachment; filename="meal-card.pkpass"' } });
}
