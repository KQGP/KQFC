'use client';
import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Field } from '@/components/ui';
import { api } from '@/lib/client';

type Row = Record<string, string | number>;

function Table({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <p className="p-6 text-center text-sm text-ink/50">{empty}</p>;
  return (
    <div className="overflow-x-auto"><table className="tbl">
      <thead><tr>{Object.keys(rows[0]).map((h) => <th key={h}>{h.replace(/_/g, ' ')}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{Object.values(r).map((v, j) => <td key={j} className="tabular-nums">{/^\d{4}-\d\d-\d\dT/.test(String(v)) ? new Date(String(v)).toLocaleString('en-GB') : String(v)}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

export default function Reports() {
  const { t } = useLang();
  const today = new Date().toISOString().slice(0, 10);
  const [type, setType] = useState<'companies' | 'restaurants'>('companies');
  const [from, setFrom] = useState(today.slice(0, 8) + '01');
  const [to, setTo] = useState(today);
  const [data, setData] = useState<{ rows: Row[]; summary?: Row[] }>({ rows: [] });
  const qs = `type=${type}&from=${from}&to=${to}`;
  useEffect(() => { api(`/api/reports?${qs}`).then((r) => r.ok && setData(r.data)); }, [qs]);
  const empty = t('No data in this range.', 'لا توجد بيانات في هذه الفترة.');

  return (
    <AppShell title={t('Reports', 'التقارير')} subtitle={t('Month-end figures for invoicing companies and paying restaurants.', 'أرقام نهاية الشهر لفوترة الشركات ودفع المطاعم.')}
      actions={<><a className="btn-ghost" href={`/api/reports?${qs}&format=csv`}><Download size={16} />CSV</a><button className="btn-ghost" onClick={() => window.print()}><Printer size={16} />PDF</button></>}>
      <div className="no-print flex flex-wrap items-end gap-3">
        <div className="inline-flex rounded-xl bg-ink/5 p-1">
          <button className={`rounded-lg px-4 py-2 text-sm font-semibold ${type === 'companies' ? 'bg-white shadow-sm' : 'text-ink/60'}`} onClick={() => setType('companies')}>{t('Company invoices', 'فواتير الشركات')}</button>
          <button className={`rounded-lg px-4 py-2 text-sm font-semibold ${type === 'restaurants' ? 'bg-white shadow-sm' : 'text-ink/60'}`} onClick={() => setType('restaurants')}>{t('Restaurant statements', 'كشوف المطاعم')}</button>
        </div>
        <Field label={t('From', 'من')}><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label={t('To', 'إلى')}><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <h2 className="hidden text-lg font-bold print:block">{type === 'companies' ? 'Client company invoice report' : 'Partner restaurant payout statement'} · {from} → {to}</h2>
      {data.summary && <section className="card !p-0"><h3 className="border-b border-ink/10 p-4 font-bold">{t('Summary', 'الملخص')}</h3><Table rows={data.summary} empty={empty} /></section>}
      <section className="card !p-0"><h3 className="border-b border-ink/10 p-4 font-bold">{type === 'companies' ? t('By company', 'حسب الشركة') : t('Itemized meals and reversals', 'تفاصيل الوجبات والاسترجاعات')}</h3><Table rows={data.rows} empty={empty} /></section>
    </AppShell>
  );
}
