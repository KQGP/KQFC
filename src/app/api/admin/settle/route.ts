import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { D, fmt } from '@/lib/money';

/** Record a payout to a restaurant: reduces the amount the hotel owes it. */
export async function POST(req: Request) {
  try {
    const { restaurantId, amount, note } = await req.json();
    const amt = D(amount);
    if (!amt.gt(0) || amt.decimalPlaces() > 2) throw new Error('Enter a valid amount');
    const left = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ payable_balance: any }[]>`SELECT payable_balance FROM restaurants WHERE id = ${restaurantId}::uuid FOR UPDATE`;
      if (!rows[0]) throw new Error('Restaurant not found');
      const bal = D(rows[0].payable_balance);
      if (amt.gt(bal)) throw new Error(`That is more than the balance owed (${fmt(bal)} SAR)`);
      await tx.restaurant.update({ where: { id: restaurantId }, data: { payableBalance: { decrement: amt } } });
      await tx.settlement.create({ data: { restaurantId, amount: amt, note: note ? String(note).slice(0, 200) : null } });
      return bal.minus(amt);
    });
    return NextResponse.json({ payable: fmt(left) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Failed' }, { status: 400 });
  }
}
