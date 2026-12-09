import { NextResponse } from 'next/server';
import { signAdminSession } from '@/lib/tokens';

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const password = String(b.password ?? '');
  const expected = process.env.HOTEL_ADMIN_PASSWORD ?? '';
  if (!expected || password !== expected) {
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set('admin_session', await signAdminSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 43200
  });
  return res;
}
