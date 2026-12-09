import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fmt } from '@/lib/money';
export const dynamic = 'force-dynamic';

export async function GET() {
  const [c, agg] = await Promise.all([
    prisma.company.findMany({ orderBy: { name: 'asc' } }),
    prisma.guestWallet.groupBy({ by: ['companyId'], where: { status: 'ACTIVE' }, _sum: { currentBalance: true } })
  ]);
  return NextResponse.json(c.map((x) => ({
    id: x.id, name: x.name, contactEmail: x.contactEmail, creditLimit: fmt(x.creditLimit),
    outstanding: fmt(agg.find((a) => a.companyId === x.id)?._sum.currentBalance ?? 0)
  })));
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const name = String(b.name ?? '').trim();
    if (!name) throw new Error('Name is required');
    if (await prisma.company.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } })) throw new Error('A company with this name already exists');
    const c = await prisma.company.create({ data: { name, contactEmail: String(b.contactEmail ?? '').trim(), creditLimit: Number(b.creditLimit) > 0 ? String(b.creditLimit) : '0' } });
    return NextResponse.json({ id: c.id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  try {
    const b = await req.json();
    const data: { creditLimit?: string; contactEmail?: string; name?: string } = {};
    if (b.creditLimit !== undefined) { if (!(Number(b.creditLimit) >= 0)) throw new Error('Invalid limit'); data.creditLimit = String(b.creditLimit); }
    if (b.contactEmail !== undefined) data.contactEmail = String(b.contactEmail).trim();
    if (b.name !== undefined && String(b.name).trim()) data.name = String(b.name).trim();
    await prisma.company.update({ where: { id: String(b.id) }, data });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
