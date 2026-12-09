'use client';
import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useLang, LangToggle } from '@/components/Lang';

type Row = Record<string, string | number>;

export default function Reports() {
  const { t } = useLang();
  const today = new Date().toISOString().slice(0, 10);
  const [type, setType] = useState<'companies' | 'restaurants'>('companies');
  const [from, setFrom] = useState(today.slice(0, 8) + '01');
  const [to, setTo] = useState(today);
  const [data, setData] = useState<{ rows: Row[]; summary?: Row[] }>({ rows: [] });
  const qs = `type=${type}&from=${from}&to=${to}`;
  useEffect(() => { fetch(`/api/reports?${qs}`).then((r) => r.json()).then(setData); }, [qs]);

  const Table = ({ rows }: { rows: Row[] }) => rows.length ? (
    <div className="overflow-x-auto rounded-xl bg-white shadow-sm print:shadow-none"><table className="w-full text-sm">
      <thead><tr className="border-b">{Object.keys(rows[0]).map((h) => <th key={h} className="p-3 text-start font-semibold">{h.replace(/_/g, ' ')}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b last:border-0">{Object.values(r).map((v, j) => <td key={j} className="p-3 tabular-nums">{String(v).includes('T') && String(v).endsWith('Z') ? new Date(String(v)).toLocaleString('en-GB') : String(v)}</td>)}</tr>)}</tbody>
    </table></div>) : <p className="p-4">{t('No data in this range.', 'لا توجد بيانات في هذه الفترة.')}</p>;

  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4">
      <header className="flex items-center justify-between"><h1 className="text-2xl font-bold">{t('Accounting reports', 'التقارير المحاسبية')}</h1><LangToggle /></header>
      <div className="no-print flex flex-wrap items-end gap-3">
        <div className="flex gap-2">
          <button className={type === 'companies' ? 'btn !py-2' : 'btn-ghost !py-2'} onClick={() => setType('companies')}>{t('Company invoices', 'فواتير الشركات')}</button>
          <button className={type === 'restaurants' ? 'btn !py-2' : 'btn-ghost !py-2'} onClick={() => setType('restaurants')}>{t('Restaurant payouts', 'مستحقات المطاعم')}</button>
        </div>
        <div><label className="label">{t('From', 'من')}</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label">{t('To', 'إلى')}</label><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <a className="btn-ghost" href={`/api/reports?${qs}&format=csv`}><Download size={16} />CSV</a>
        <button className="btn-ghost" onClick={() => window.print()}><Printer size={16} />PDF</button>
      </div>
      <h2 className="hidden print:block text-lg font-semibold">{type === 'companies' ? 'Client company invoice report' : 'Partner restaurant payout statement'} · {from} → {to}</h2>
      {data.summary && <><h3 className="font-semibold">{t('Summary', 'الملخص')}</h3><Table rows={data.summary} /></>}
      <h3 className="font-semibold">{type === 'companies' ? t('By company', 'حسب الشركة') : t('Itemized redemptions', 'تفاصيل العمليات')}</h3>
      <Table rows={data.rows} />
    </main>
  );
}
