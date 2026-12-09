import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { verifyPassToken } from '@/lib/tokens';
import { appleConfigured } from '@/lib/apple';
import { googleConfigured } from '@/lib/google';
import PassCard from './PassCard';
export const dynamic = 'force-dynamic';

export default async function PassPage({ params }: { params: { pass_token: string } }) {
  if (!(await verifyPassToken(params.pass_token))) notFound();
  const w = await prisma.guestWallet.findUnique({ where: { passToken: params.pass_token }, include: { company: true } });
  if (!w) notFound();
  return <PassCard token={w.passToken} hotel={process.env.HOTEL_NAME ?? 'Hotel'} guest={w.guestName} company={w.company.name}
    initial={{ balance: w.currentBalance.toFixed(2), status: w.status, expiresAt: w.expiresAt.toISOString() }}
    apple={appleConfigured()} google={googleConfigured()} />;
}
