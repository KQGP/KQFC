'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge } from '@/components/ui';
import { api } from '@/lib/client';

type L = { id: string; at: string; actor: string; role: string; action: string; target: string | null; details: Record<string, unknown> | null };

export default function Audit() {
  const { t, lang } = useLang();
  const [rows, setRows] = useState<L[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { const h = setTimeout(async () => { const r = await api(`/api/admin/audit?q=${encodeURIComponent(q)}`); if (r.ok) setRows(r.data); }, 250); return () => clearTimeout(h); }, [q]);
  const tone = (a: string) => (/revoke|disable|delete|reverse/.test(a) ? 'bad' : /settlement|topup|issue/.test(a) ? 'ok' : 'muted') as 'bad' | 'ok' | 'muted';
  return (
    <AppShell title={t('Audit log', 'سجل العمليات')} subtitle={t('Who did what, newest first. The log cannot be edited.', 'من فعل ماذا، الأحدث أولاً. لا يمكن تعديل السجل.')}>
      <div className="relative max-w-md"><Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" /><input className="input !ps-9" placeholder={t('Search person, action or item (e.g. revoke, Ahmed)', 'ابحث بالشخص أو العملية أو العنصر')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card !p-0 overflow-x-auto">
        <table className="tbl">
          <thead><tr>{[t('When', 'الوقت'), t('Who', 'الشخص'), t('Action', 'العملية'), t('Item', 'العنصر'), t('Details', 'التفاصيل')].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-ink/70">{new Date(r.at).toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td><div className="font-semibold">{r.actor}</div><div className="text-xs text-ink/50">{r.role}</div></td>
                <td><Badge tone={tone(r.action)}>{r.action}</Badge></td>
                <td>{r.target ?? '—'}</td>
                <td className="max-w-xs break-words font-mono text-xs text-ink/60" dir="ltr">{r.details ? JSON.stringify(r.details) : ''}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="py-10 text-center text-ink/50">{t('Nothing logged yet.', 'لا توجد عمليات مسجلة.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
