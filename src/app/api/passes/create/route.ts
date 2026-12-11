import { NextResponse } from 'next/server';
import { createPass } from '@/lib/ledger';
import { audit, guard } from '@/lib/auth';

export async function POST(req: Request) {
  const g = await guard(['ADMIN', 'STAFF']); if (g.res) return g.res;
  try {
    const b = await req.json();
    if (!b.companyId || !String(b.guestName ?? '').trim() || !String(b.roomOrRef ?? '').trim()) throw new Error('Company, guest name and room/ID are required');
    let expiresAt: Date;
    if (b.expiresAt) expiresAt = new Date(b.expiresAt);
    else {
      const days = Number(b.days);
      if (!(days >= 1 && days <= 365)) throw new Error('Days must be between 1 and 365');
      expiresAt = new Date(Date.now() + days * 86400_000);
    }
    if (isNaN(expiresAt.getTime())) throw new Error('Invalid expiry');
    const w = await createPass({ companyId: String(b.companyId), guestName: String(b.guestName).trim(), roomOrRef: String(b.roomOrRef).trim(), amount: String(b.amount), expiresAt, actor: g.s.name });
    await audit(g.s, 'pass.issue', `${w.guestName} (${w.roomOrRef})`, { amount: String(b.amount), expiresAt: w.expiresAt.toISOString() });
    return NextResponse.json({ id: w.id, url: `${process.env.APP_URL}/pass/${w.passToken}` });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
