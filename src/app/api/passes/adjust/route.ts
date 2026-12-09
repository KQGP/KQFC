import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { D } from '@/lib/money';
import { notifyWalletUpdate } from '@/lib/push';
import crypto from 'crypto';

export async function POST(req: Request) {
  try {
    const { id, action, amount } = await req.json();
    await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ current_balance: any; status: string; expires_at: Date }[]>`SELECT current_balance, status::text AS status, expires_at FROM guest_wallets WHERE id = ${id}::uuid FOR UPDATE`;
      const w = rows[0];
      if (!w) throw new Error('Pass not found');
      const bal = D(w.current_balance);
      if (action === 'TOPUP') {
        const amt = D(amount);
        if (!amt.gt(0)) throw new Error('Amount must be greater than 0');
        if (w.status !== 'ACTIVE') throw new Error('Pass is not active');
        const after = bal.plus(amt);
        await tx.guestWallet.update({ where: { id }, data: { currentBalance: after, updatedAt: new Date() } });
        await tx.transaction.create({ data: { idempotencyKey: `topup:${crypto.randomUUID()}`, walletId: id, type: 'ISSUANCE', amount: amt, balanceAfter: after, status: 'APPROVED' } });
      } else if (action === 'EXTEND') {
        const days = Number(amount);
        if (!(days > 0 && days <= 90)) throw new Error('Enter between 1 and 90 days');
        if (w.status !== 'ACTIVE') throw new Error('Only active passes can be extended');
        const base = Math.max(w.expires_at.getTime(), Date.now());
        await tx.guestWallet.update({ where: { id }, data: { expiresAt: new Date(base + days * 86400_000), updatedAt: new Date() } });
      } else if (action === 'REVOKE') {
        await tx.guestWallet.update({ where: { id }, data: { currentBalance: 0, status: 'SUSPENDED', updatedAt: new Date() } });
        if (bal.gt(0)) await tx.transaction.create({ data: { idempotencyKey: `revoke:${crypto.randomUUID()}`, walletId: id, type: 'EXPIRY_VOID', amount: bal, balanceAfter: 0, status: 'APPROVED' } });
      } else throw new Error('Unknown action');
    });
    notifyWalletUpdate(id);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
