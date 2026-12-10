'use client';
import { useCallback, useEffect, useState } from 'react';
import { Banknote } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge, Field, Modal, Stat, useUI } from '@/components/ui';
import { api } from '@/lib/client';

type R = { id: string; code: string | null; name: string; active: boolean; payable: string; settlements: { at: string; amount: string; note: string | null }[] };

export default function Payouts() {
  const { t, lang } = useLang();
  const { toast } = useUI();
  const [rs, setRs] = useState<R[]>([]);
  const [pay, setPay] = useState<{ r: R; amount: string; note: string } | null>(null);
  const load = useCallback(async () => { const r = await api('/api/accounting/restaurants'); if (r.ok) setRs(r.data); }, []);
  useEffect(() => { load(); }, [load]);
  const loc = lang === 'ar' ? 'ar-SA' : 'en-GB';

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!pay) return;
    const r = await api('/api/accounting/settle', { body: { restaurantId: pay.r.id, amount: pay.amount, note: pay.note } });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(t('Payout recorded', 'تم تسجيل الدفعة')); setPay(null); load();
  }

  return (
    <AppShell title={t('Restaurant payouts', 'مستحقات المطاعم')} subtitle={t('What the hotel owes each partner restaurant. Record a payout after you transfer the money.', 'ما يستحقه كل مطعم شريك. سجّل الدفعة بعد تحويل المبلغ.')}>
      <Stat label={t('Total owed to restaurants', 'إجمالي المستحق للمطاعم')} value={rs.reduce((s, r) => s + Number(r.payable), 0).toFixed(2)} unit="SAR" />
      <div className="card !p-0 overflow-x-auto">
        <table className="tbl">
          <thead><tr>{[t('Restaurant', 'المطعم'), t('Hotel owes', 'المستحق'), t('Recent payouts', 'آخر الدفعات'), ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>
            {rs.map((r) => (
              <tr key={r.id} className="align-top">
                <td><div className="font-semibold">{r.name}</div>{!r.active && <Badge tone="bad">{t('Disabled', 'معطل')}</Badge>}</td>
                <td className="text-lg font-bold tabular-nums">{r.payable} <span className="text-xs font-medium text-ink/50">SAR</span></td>
                <td className="text-xs text-ink/70">{r.settlements.length ? r.settlements.map((s, i) => <div key={i}>{new Date(s.at).toLocaleDateString(loc)} · <b>{s.amount}</b>{s.note ? ` · ${s.note}` : ''}</div>) : '—'}</td>
                <td className="text-end"><button className="btn btn-sm" disabled={Number(r.payable) <= 0} onClick={() => setPay({ r, amount: r.payable, note: '' })}><Banknote size={14} />{t('Record payout', 'تسجيل دفعة')}</button></td>
              </tr>
            ))}
            {!rs.length && <tr><td colSpan={4} className="py-10 text-center text-ink/50">{t('No restaurants yet.', 'لا توجد مطاعم.')}</td></tr>}
          </tbody>
        </table>
      </div>
      {pay && (
        <Modal title={`${t('Payout to', 'دفعة إلى')} ${pay.r.name}`} onClose={() => setPay(null)}>
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-ink/70">{t('Currently owed', 'المستحق حالياً')}: <b>{pay.r.payable} SAR</b></p>
            <Field label={t('Amount paid (SAR)', 'المبلغ المدفوع (ريال)')}><input className="input" required autoFocus inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
            <Field label={t('Note (optional), e.g. transfer reference', 'ملاحظة (اختياري) مثل رقم التحويل')}><input className="input" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setPay(null)}>{t('Cancel', 'إلغاء')}</button><button className="btn">{t('Record payout', 'تسجيل الدفعة')}</button></div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
