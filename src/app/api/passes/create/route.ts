import { NextResponse } from 'next/server';
import { createPass } from '@/lib/ledger';

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!b.companyId || !String(b.guestName ?? '').trim() || !String(b.roomOrRef ?? '').trim()) throw new Error('Company, guest name and room/ID are required');
    let expiresAt: Date;
    if (b.expiresAt) expiresAt = new Date(b.expiresAt);
    else {
      const days = Number(b.days);
      if (!(days > 0)) throw new Error('Stay duration is required');
      expiresAt = new Date(Date.now() + days * 86400_000);
    }
    if (isNaN(expiresAt.getTime())) throw new Error('Invalid expiry');
    const w = await createPass({ companyId: b.companyId, guestName: String(b.guestName).trim(), roomOrRef: String(b.roomOrRef).trim(), amount: String(b.amount), expiresAt });
    return NextResponse.json({ id: w.id, token: w.passToken, url: `${process.env.APP_URL}/pass/${w.passToken}`, expiresAt: w.expiresAt });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
