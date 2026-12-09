import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { cashierFromCookie } from '@/lib/tokens';
export const dynamic = 'force-dynamic';

export async function GET() {
  const id = await cashierFromCookie(cookies().get('cashier')?.value);
  const r = id ? await prisma.restaurant.findUnique({ where: { id } }) : null;
  return r ? NextResponse.json({ name: r.name }) : NextResponse.json({ error: 'no session' }, { status: 401 });
}
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set('cashier', '', { path: '/', maxAge: 0 });
  return res;
}
