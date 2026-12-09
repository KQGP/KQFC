import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import crypto from 'crypto';
import { signPassToken } from '@/lib/tokens';

export async function POST(req: Request) {
  try {
    const { id } = await req.json();
    if (!id || typeof id !== 'string') return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    const serial = crypto.randomUUID();
    const token = await signPassToken(serial);

    const w = await prisma.guestWallet.update({
      where: { id },
      data: {
        serialNumber: serial,
        passToken: token,
        updatedAt: new Date()
      }
    });

    return NextResponse.json({ token: w.passToken, url: `${process.env.APP_URL}/pass/${w.passToken}` });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
