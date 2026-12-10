import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { D } from '@/lib/money';
import { audit, guard } from '@/lib/auth';
import { replaceQr } from '@/lib/ledger';

export async function POST(req: Request) {
  const g = await guard(['ADMIN', 'STAFF']); if (g.res) return g.res;
  try {
    const { id, action, amount } = await req.json();
    if (action === 'REPLACE_QR') {
      const token = await replaceQr(String(id));
      const w = await prisma.guestWallet.findUnique({ where: { id: String(id) } });
      await audit(g.s, 'pass.replace_qr', `${w?.guestName} (${w?.roomOrRef})`);
      return NextResponse.json({ ok: true, url: `${process.env.APP_URL}/pass/${token}` });
    }
    const label = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ current_balance: any; status: string; expires_at: Date; guest_name: string; room_or_ref: string }[]>`SELECT current_balance, status::text AS status, expires_at, guest_name, room_or_ref FROM guest_wallets WHERE id = ${String(id)}::uuid FOR UPDATE`;
      const w = rows[0];
      if (!w) throw new Error('Pass not found');
      const bal = D(w.current_balance);
      if (action === 'TOPUP') {
        const amt = D(amount);
        if (!amt.gt(0) || amt.decimalPlaces() > 2) throw new Error('Enter a valid amount');
        if (w.status !== 'ACTIVE') throw new Error('Pass is not active');
        const after = bal.plus(amt);
        await tx.guestWallet.update({ where: { id }, data: { currentBalance: after, updatedAt: new Date() } });
        await tx.transaction.create({ data: { idempotencyKey: `topup:${crypto.randomUUID()}`, walletId: id, type: 'ISSUANCE', amount: amt, balanceAfter: after, status: 'APPROVED', actor: g.s.name } });
        await audit(g.s, 'pass.topup', `${w.guest_name} (${w.room_or_ref})`, { amount: String(amount) });
      } else if (action === 'EXTEND') {
        const days = Number(amount);
        if (!(days > 0 && days <= 90)) throw new Error('Enter between 1 and 90 days');
        if (w.status !== 'ACTIVE') throw new Error('Only active passes can be extended');
        const base = Math.max(w.expires_at.getTime(), Date.now());
        await tx.guestWallet.update({ where: { id }, data: { expiresAt: new Date(base + days * 86400_000), updatedAt: new Date() } });
        await audit(g.s, 'pass.extend', `${w.guest_name} (${w.room_or_ref})`, { days });
      } else if (action === 'REVOKE') {
        await tx.guestWallet.update({ where: { id }, data: { currentBalance: 0, status: 'SUSPENDED', updatedAt: new Date() } });
        if (bal.gt(0)) await tx.transaction.create({ data: { idempotencyKey: `revoke:${crypto.randomUUID()}`, walletId: id, type: 'EXPIRY_VOID', amount: bal, balanceAfter: 0, status: 'APPROVED', actor: g.s.name } });
        await audit(g.s, 'pass.revoke', `${w.guest_name} (${w.room_or_ref})`, { voided: bal.toFixed(2) });
      } else throw new Error('Unknown action');
      return w.guest_name;
    });
    return NextResponse.json({ ok: true, label });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
