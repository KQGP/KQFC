import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { adminFromCookie } from '@/lib/tokens';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ok = await adminFromCookie(cookies().get('admin_session')?.value);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false }, { status: 401 });
}
