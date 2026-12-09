import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { fmt } from '@/lib/money';
export const dynamic = 'force-dynamic';

const CODE = /^[A-Za-z0-9_-]{1,20}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  const rs = await prisma.restaurant.findMany({ orderBy: { createdAt: 'asc' }, include: { settlements: { orderBy: { createdAt: 'desc' }, take: 3 } } });
  return NextResponse.json(rs.map((r) => ({
    id: r.id, code: r.code, name: r.name, payable: fmt(r.payableBalance),
    settlements: r.settlements.map((s) => ({ at: s.createdAt, amount: fmt(s.amount), note: s.note }))
  })));
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const name = String(b.name ?? '').trim();
    const pin = String(b.pin ?? '');
    if (!name) throw new Error('Name is required');
    if (pin.length < 4 || pin.length > 20) throw new Error('Password must be 4 to 20 characters');
    let code = String(b.code ?? '').trim();
    if (code) {
      if (!CODE.test(code) || UUID.test(code)) throw new Error('ID can only use letters, numbers, - and _ (max 20)');
      if (await prisma.restaurant.findUnique({ where: { code } })) throw new Error('That ID is already used');
    } else {
      const all = await prisma.restaurant.findMany({ select: { code: true } });
      code = String(Math.max(0, ...all.map((x) => (/^\d+$/.test(x.code ?? '') ? Number(x.code) : 0))) + 1);
    }
    const r = await prisma.restaurant.create({ data: { name, code, pinCode: await bcrypt.hash(pin, 10) } });
    return NextResponse.json({ id: r.id, code: r.code, name: r.name });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  try {
    const b = await req.json();
    const data: { pinCode?: string; name?: string } = {};
    if (b.pin !== undefined) {
      const pin = String(b.pin);
      if (pin.length < 4 || pin.length > 20) throw new Error('Password must be 4 to 20 characters');
      data.pinCode = await bcrypt.hash(pin, 10);
    }
    if (b.name !== undefined) { if (!String(b.name).trim()) throw new Error('Name is required'); data.name = String(b.name).trim(); }
    await prisma.restaurant.update({ where: { id: String(b.id) }, data });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
