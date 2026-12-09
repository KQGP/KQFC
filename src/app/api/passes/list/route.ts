import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fmt } from '@/lib/money';
export const dynamic = 'force-dynamic';

export async function GET() {
  const wallets = await prisma.guestWallet.findMany({ where: { status: 'ACTIVE' }, include: { company: true }, orderBy: { createdAt: 'desc' }, take: 300 });
  const totals = await prisma.guestWallet.groupBy({ by: ['companyId'], where: { status: 'ACTIVE' }, _sum: { currentBalance: true }, _count: true });
  const companies = await prisma.company.findMany();
  return NextResponse.json({
    wallets: wallets.map((w) => ({ id: w.id, token: w.passToken, guestName: w.guestName, roomOrRef: w.roomOrRef, company: w.company.name, balance: fmt(w.currentBalance), initial: fmt(w.initialBalance), expiresAt: w.expiresAt })),
    totals: totals.map((t) => ({ company: companies.find((c) => c.id === t.companyId)?.name ?? '', passes: t._count, balance: fmt(t._sum.currentBalance ?? 0) }))
  });
}
