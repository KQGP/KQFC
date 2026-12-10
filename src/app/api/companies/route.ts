import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fmt } from '@/lib/money';
import { audit, guard } from '@/lib/auth';
export const dynamic = 'force-dynamic';
const fail = (e: any) => NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });

export async function GET(req: Request) {
  const g = await guard(['ADMIN', 'ACCOUNTANT', 'STAFF']); if (g.res) return g.res;
  const onlyActive = new URL(req.url).searchParams.get('active') === '1';
  const [c, agg] = await Promise.all([
    prisma.company.findMany({ where: onlyActive ? { active: true } : {}, orderBy: { name: 'asc' }, include: { _count: { select: { wallets: true } } } }),
    prisma.guestWallet.groupBy({ by: ['companyId'], where: { status: 'ACTIVE', expiresAt: { gt: new Date() } }, _sum: { currentBalance: true } })
  ]);
  return NextResponse.json(c.map((x) => ({
    id: x.id, name: x.name, contactEmail: x.contactEmail, creditLimit: fmt(x.creditLimit), active: x.active, passes: x._count.wallets,
    outstanding: fmt(agg.find((a) => a.companyId === x.id)?._sum.currentBalance ?? 0)
  })));
}

async function uniqueName(name: string, selfId?: string) {
  const other = await prisma.company.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
  if (other && other.id !== selfId) throw new Error('A company with this name already exists');
}

export async function POST(req: Request) {
  const g = await guard(['ADMIN']); if (g.res) return g.res;
  try {
    const b = await req.json();
    const name = String(b.name ?? '').trim();
    if (!name) throw new Error('Name is required');
    if (b.creditLimit !== undefined && b.creditLimit !== '' && !(Number(b.creditLimit) >= 0)) throw new Error('Invalid credit limit');
    await uniqueName(name);
    const c = await prisma.company.create({ data: { name, contactEmail: String(b.contactEmail ?? '').trim(), creditLimit: Number(b.creditLimit) > 0 ? String(b.creditLimit) : '0' } });
    await audit(g.s, 'company.create', c.name);
    return NextResponse.json({ id: c.id });
  } catch (e) { return fail(e); }
}

export async function PATCH(req: Request) {
  const g = await guard(['ADMIN']); if (g.res) return g.res;
  try {
    const b = await req.json();
    const cur = await prisma.company.findUnique({ where: { id: String(b.id) } });
    if (!cur) throw new Error('Company not found');
    const data: { name?: string; creditLimit?: string; contactEmail?: string; active?: boolean } = {};
    const actions: string[] = [];
    if (b.name !== undefined) { const n = String(b.name).trim(); if (!n) throw new Error('Name is required'); if (n !== cur.name) { await uniqueName(n, cur.id); data.name = n; actions.push('company.rename'); } }
    if (b.contactEmail !== undefined) { data.contactEmail = String(b.contactEmail).trim(); actions.push('company.update'); }
    if (b.creditLimit !== undefined) { if (!(Number(b.creditLimit) >= 0)) throw new Error('Invalid credit limit'); data.creditLimit = String(b.creditLimit); actions.push('company.update'); }
    if (b.active !== undefined && !!b.active !== cur.active) { data.active = !!b.active; actions.push(b.active ? 'company.enable' : 'company.disable'); }
    if (!actions.length) return NextResponse.json({ ok: true });
    await prisma.company.update({ where: { id: cur.id }, data });
    for (const a of new Set(actions)) await audit(g.s, a, cur.name);
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}

export async function DELETE(req: Request) {
  const g = await guard(['ADMIN']); if (g.res) return g.res;
  try {
    const { id } = await req.json();
    const c = await prisma.company.findUnique({ where: { id: String(id) }, include: { _count: { select: { wallets: true } } } });
    if (!c) throw new Error('Company not found');
    if (c._count.wallets > 0) throw new Error('This company has passes, so it cannot be deleted. Disable it instead.');
    await prisma.company.delete({ where: { id: c.id } });
    await audit(g.s, 'company.delete', c.name);
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}
