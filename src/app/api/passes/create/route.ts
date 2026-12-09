import { NextResponse } from 'next/server';
import { createPass } from '@/lib/ledger';
import { prisma } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const companyName = String(b.companyName ?? '').trim();
    if (!companyName || !String(b.guestName ?? '').trim() || !String(b.roomOrRef ?? '').trim()) throw new Error('Company, guest name and room/ID are required');
    let expiresAt: Date;
    if (b.expiresAt) expiresAt = new Date(b.expiresAt);
    else {
      const days = Number(b.days);
      if (!(days > 0)) throw new Error('Stay duration is required');
      expiresAt = new Date(Date.now() + days * 86400_000);
    }
    if (isNaN(expiresAt.getTime())) throw new Error('Invalid expiry');
    // Find the company by name (ignoring upper/lower case) or create it on the spot
    const company = (await prisma.company.findFirst({ where: { name: { equals: companyName, mode: 'insensitive' } } }))
      ?? (await prisma.company.create({ data: { name: companyName, contactEmail: '', creditLimit: 0 } }));
    const w = await createPass({ companyId: company.id, guestName: String(b.guestName).trim(), roomOrRef: String(b.roomOrRef).trim(), amount: String(b.amount), expiresAt });
    return NextResponse.json({ id: w.id, token: w.passToken, url: `${process.env.APP_URL}/pass/${w.passToken}`, expiresAt: w.expiresAt });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
