import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { verifyPassToken } from '@/lib/tokens';

export const dynamic = 'force-dynamic';

export default async function PassPage({ params }: { params: { pass_token: string } }) {
  const serial = await verifyPassToken(params.pass_token);
  if (!serial) notFound();
  const w = await prisma.guestWallet.findUnique({ where: { passToken: params.pass_token }, include: { company: true } });
  if (!w) notFound();
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <div className="rounded-2xl bg-[#0f3438] p-5 text-white shadow-lg">
        <div className="text-lg font-bold">{process.env.HOTEL_NAME ?? 'Hotel'}</div>
        <div className="mt-3 text-sm text-white/70">{w.company.name}</div>
        <div className="text-xl font-semibold">{w.guestName}</div>
        <div className="mt-4 text-5xl font-bold tabular-nums">{Number(w.currentBalance).toFixed(2)} <span className="text-lg font-medium">SAR</span></div>
        <div className="mt-2 text-sm text-white/70">Room/Ref: {w.roomOrRef}</div>
        <div className="mt-1 text-sm text-white/70">Expires: {w.expiresAt.toLocaleString()}</div>
        <div className="mt-4 text-sm">Status: {w.status === 'ACTIVE' && w.expiresAt.getTime() <= Date.now() ? 'EXPIRED' : w.status}</div>
      </div>
      <p className="text-sm">Show this page/QR context to cashier if needed. Cashier should scan the QR code that contains the pass token.</p>
    </main>
  );
}
