import { NextResponse } from 'next/server';
import { audit, guard } from '@/lib/auth';
import { reverseTransaction } from '@/lib/ledger';

export async function POST(req: Request) {
  const g = await guard(['ADMIN', 'STAFF']); if (g.res) return g.res;
  try {
    const { txId } = await req.json();
    const r = await reverseTransaction({ txId: String(txId), actor: g.s.name });
    await audit(g.s, 'tx.reverse', String(txId), { creditRestored: r.restored });
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
