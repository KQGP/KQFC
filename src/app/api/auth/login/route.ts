import { NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import crypto from 'crypto';

const attempts = new Map<string, { n: number; t: number }>(); // per-instance throttle
const sha = (s: string) => crypto.createHash('sha256').update(s).digest();

export async function POST(req: Request) {
  const expected = process.env.HOTEL_ADMIN_PASSWORD;
  if (!expected || !process.env.JWT_SECRET) return NextResponse.json({ error: 'Server is missing HOTEL_ADMIN_PASSWORD or JWT_SECRET' }, { status: 500 });
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  const a = attempts.get(ip);
  const fresh = a && Date.now() - a.t < 300_000;
  if (fresh && a.n >= 8) return NextResponse.json({ error: 'Too many attempts. Try again in 5 minutes.' }, { status: 429 });

  const { password, remember } = await req.json().catch(() => ({}));
  if (!crypto.timingSafeEqual(sha(String(password ?? '')), sha(expected))) {
    attempts.set(ip, { n: fresh ? a.n + 1 : 1, t: fresh ? a.t : Date.now() });
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }
  attempts.delete(ip);

  const token = await new SignJWT({ role: 'staff' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt()
    .setExpirationTime(remember ? '30d' : '12h').sign(new TextEncoder().encode(process.env.JWT_SECRET));
  const res = NextResponse.json({ ok: true });
  res.cookies.set('staff', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', ...(remember ? { maxAge: 30 * 86400 } : {}) });
  return res;
}
