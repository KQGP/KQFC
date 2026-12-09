import { waitUntil } from '@vercel/functions';
import { prisma } from './db';
import { appleConfigured, sendApnsPush } from './apple';
import { googleConfigured, googlePatch } from './google';

/** Runs after the response is sent. waitUntil keeps the serverless function alive until the pushes finish. */
export function notifyWalletUpdate(walletId: string) {
  waitUntil((async () => {
    const w = await prisma.guestWallet.findUnique({ where: { id: walletId }, include: { company: true } });
    if (!w) return;
    const r = await Promise.allSettled([
      appleConfigured() && w.pushToken ? sendApnsPush(w.pushToken) : Promise.resolve(),
      googleConfigured() ? googlePatch(w, w.company.name) : Promise.resolve()
    ]);
    r.forEach((x) => x.status === 'rejected' && console.error('wallet push failed', x.reason));
  })().catch((e) => console.error('notifyWalletUpdate', e)));
}
