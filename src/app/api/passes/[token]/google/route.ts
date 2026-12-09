import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { googleConfigured, googleSaveUrl } from '@/lib/google';
export const runtime = 'nodejs';

export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!googleConfigured()) return NextResponse.json({ error: 'Google Wallet is not configured' }, { status: 503 });
  const w = await prisma.guestWallet.findUnique({ where: { passToken: params.token }, include: { company: true } });
  if (!w) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.redirect(await googleSaveUrl(w, w.company.name), 302);
}
