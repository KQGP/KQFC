import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { signCashierSession } from '@/lib/tokens';

const attempts = new Map<string, { n: number; t: number }>(); // per-instance brute-force throttle (use Redis if you scale out)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const { restaurantId, pin, remember } = await req.json().catch(() => ({}));
  const id = String(restaurantId ?? '').trim();
  const a = attempts.get(id);
  if (a && Date.now() - a.t < 300_000 && a.n >= 5) return NextResponse.json({ error: 'Too many attempts. Try again in 5 minutes.' }, { status: 429 });
  const r = UUID.test(id)
    ? await prisma.restaurant.findUnique({ where: { id } })
    : /^[A-Za-z0-9_-]{1,20}$/.test(id) ? await prisma.restaurant.findUnique({ where: { code: id } }) : null; // short ID like "1"
  if (!r || !(await bcrypt.compare(String(pin ?? ''), r.pinCode))) {
    attempts.set(id, { n: a && Date.now() - a.t < 300_000 ? a.n + 1 : 1, t: a && Date.now() - a.t < 300_000 ? a.t : Date.now() });
    return NextResponse.json({ error: 'Wrong restaurant ID or PIN' }, { status: 401 });
  }
  attempts.delete(id);
  const res = NextResponse.json({ name: r.name });
  res.cookies.set('cashier', await signCashierSession(r.id, !!remember), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: remember ? 30 * 86400 : 43200 });
  return res;
}
