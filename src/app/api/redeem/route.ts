import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { cashierFromCookie } from '@/lib/tokens';
import { redeem } from '@/lib/ledger';

export async function POST(req: Request) {
  const restaurantId = await cashierFromCookie(cookies().get('cashier')?.value);
  if (!restaurantId) return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const key = b.idempotencyKey ?? req.headers.get('idempotency-key');
  if (!b.token || !b.amount || !key) return NextResponse.json({ error: 'token, amount and idempotencyKey required' }, { status: 400 });
  const res = await redeem({ token: String(b.token), amount: String(b.amount), idempotencyKey: `${restaurantId}:${key}`, restaurantId });
  return NextResponse.json(res);
}
