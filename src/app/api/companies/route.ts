import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
export const dynamic = 'force-dynamic';

export async function GET() {
  const c = await prisma.company.findMany({ orderBy: { name: 'asc' } });
  return NextResponse.json(c.map((x) => ({ id: x.id, name: x.name })));
}
export async function POST(req: Request) {
  const b = await req.json();
  if (!b.name || !b.contactEmail) return NextResponse.json({ error: 'name and contactEmail required' }, { status: 400 });
  const c = await prisma.company.create({ data: { name: b.name, contactEmail: b.contactEmail, creditLimit: b.creditLimit ?? 0 } });
  return NextResponse.json(c);
}
