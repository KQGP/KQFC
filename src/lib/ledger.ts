import { Prisma } from '@prisma/client';
import crypto from 'crypto';
import { prisma } from './db';
import { D, fmt } from './money';
import { signPassToken, verifyPassToken } from './tokens';
import { notifyWalletUpdate } from './push';

export type RedeemResult = {
  status: 'APPROVED' | 'DECLINED'; amount: string; balanceAfter: string | null;
  guestName?: string; reason?: string; replay?: boolean;
};

type LockedRow = { id: string; guest_name: string; current_balance: Prisma.Decimal; status: string; expires_at: Date };

/** The cashier may scan the pass code itself OR the guest-link QR (https://…/pass/<token>). Accept both. */
function extractToken(raw: string): string {
  const s = String(raw ?? '').trim();
  const m = s.match(/\/pass\/([^/?#\s]+)/);
  return m ? decodeURIComponent(m[1]) : s;
}

export async function redeem(p: { token: string; amount: string; idempotencyKey: string; restaurantId: string }): Promise<RedeemResult> {
  const token = extractToken(p.token);
  const amt = (() => { try { return D(p.amount); } catch { return D(0); } })();
  if (!amt.gt(0) || amt.decimalPlaces() > 2) return { status: 'DECLINED', amount: p.amount, balanceAfter: null, reason: 'Invalid amount' };
  const serial = await verifyPassToken(token);
  if (!serial) return { status: 'DECLINED', amount: fmt(amt), balanceAfter: null, reason: 'Invalid pass (bad signature)' };

  const out = await prisma.$transaction(async (tx) => {
    // Row lock: concurrent scans of the same pass queue up here.
    const rows = await tx.$queryRaw<LockedRow[]>`
      SELECT id, guest_name, current_balance, status::text AS status, expires_at
      FROM guest_wallets WHERE pass_token = ${token} AND serial_number = ${serial} FOR UPDATE`;
    const w = rows[0];
    if (!w) return { res: { status: 'DECLINED', amount: fmt(amt), balanceAfter: null, reason: 'Pass not found' } as RedeemResult };

    // Idempotency check happens AFTER the lock so duplicate concurrent requests see the first one's row.
    const dup = await tx.transaction.findUnique({ where: { idempotencyKey: p.idempotencyKey } });
    if (dup) {
      return { res: { status: dup.status, amount: fmt(dup.amount), balanceAfter: fmt(dup.balanceAfter), guestName: w.guest_name, reason: dup.declineReason ?? undefined, replay: true } as RedeemResult };
    }

    const bal = D(w.current_balance);
    let reason: string | null = null;
    if (w.status === 'SUSPENDED') reason = 'Pass Suspended';
    else if (w.status === 'EXPIRED' || w.expires_at.getTime() <= Date.now()) reason = 'Pass Expired';
    else if (bal.lt(amt)) reason = `Insufficient Balance: Only ${fmt(bal)} SAR left`;

    if (reason) {
      await tx.transaction.create({ data: { idempotencyKey: p.idempotencyKey, walletId: w.id, restaurantId: p.restaurantId, type: 'REDEMPTION', amount: amt, balanceAfter: bal, status: 'DECLINED', declineReason: reason } });
      return { res: { status: 'DECLINED', amount: fmt(amt), balanceAfter: fmt(bal), guestName: w.guest_name, reason } as RedeemResult };
    }

    const after = bal.minus(amt);
    await tx.guestWallet.update({ where: { id: w.id }, data: { currentBalance: after, updatedAt: new Date() } });
    await tx.restaurant.update({ where: { id: p.restaurantId }, data: { payableBalance: { increment: amt } } });
    await tx.transaction.create({ data: { idempotencyKey: p.idempotencyKey, walletId: w.id, restaurantId: p.restaurantId, type: 'REDEMPTION', amount: amt, balanceAfter: after, status: 'APPROVED' } });
    return { walletId: w.id, res: { status: 'APPROVED', amount: fmt(amt), balanceAfter: fmt(after), guestName: w.guest_name } as RedeemResult };
  }, { timeout: 10000 });

  if ('walletId' in out && out.walletId) notifyWalletUpdate(out.walletId);
  return out.res;
}

export async function createPass(p: { companyId: string; guestName: string; roomOrRef: string; amount: string; expiresAt: Date }) {
  const amt = D(p.amount);
  if (!amt.gt(0)) throw new Error('Amount must be greater than 0');
  if (p.expiresAt.getTime() <= Date.now()) throw new Error('Expiry must be in the future');
  const serial = crypto.randomUUID();
  const token = await signPassToken(serial);

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ credit_limit: Prisma.Decimal }[]>`SELECT credit_limit FROM companies WHERE id = ${p.companyId}::uuid FOR UPDATE`;
    if (!locked[0]) throw new Error('Company not found');
    const limit = D(locked[0].credit_limit);
    if (limit.gt(0)) {
      const agg = await tx.guestWallet.aggregate({ where: { companyId: p.companyId, status: 'ACTIVE' }, _sum: { currentBalance: true } });
      const outstanding = D(agg._sum.currentBalance ?? 0);
      if (outstanding.plus(amt).gt(limit)) throw new Error(`Company credit limit exceeded (outstanding ${fmt(outstanding)} of ${fmt(limit)} SAR)`);
    }
    const w = await tx.guestWallet.create({
      data: { passToken: token, serialNumber: serial, guestName: p.guestName, roomOrRef: p.roomOrRef, companyId: p.companyId, initialBalance: amt, currentBalance: amt, expiresAt: p.expiresAt }
    });
    await tx.transaction.create({ data: { idempotencyKey: `issue:${w.id}`, walletId: w.id, type: 'ISSUANCE', amount: amt, balanceAfter: amt, status: 'APPROVED' } });
    return w;
  });
}
