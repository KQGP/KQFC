import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { verifyPassToken } from '@/lib/tokens';
import PassCard from './PassCard';
export const dynamic = 'force-dynamic';

export default async function PassPage({ params }: { params: { pass_token: string } }) {
  const parsed = await verifyPassToken(params.pass_token);
  if (!parsed) notFound();
  const w = await prisma.guestWallet.findUnique({ where: { passToken: params.pass_token }, include: { company: true } });
  if (!w) notFound(); // also the case for a QR that reception replaced
  return <PassCard token={w.passToken} hotel={process.env.HOTEL_NAME ?? 'Hotel'} guest={w.guestName} company={w.company.name}
    initial={{ balance: w.currentBalance.toFixed(2), status: w.status === 'ACTIVE' && w.expiresAt.getTime() <= Date.now() ? 'EXPIRED' : w.status, stopReason: w.stopReason, expiresAt: w.expiresAt.toISOString(), history: [] }} />;
}
