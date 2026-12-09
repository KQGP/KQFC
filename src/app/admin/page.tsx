'use client';
import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { useLang } from '@/components/Lang';
import Nav from '@/components/Nav';

type R = { id: string; code: string | null; name: string; payable: string; settlements: { at: string; amount: string; note: string | null }[] };
type C = { id: string; name: string; contactEmail: string; outstanding: string };

const post = (url: string, body: unknown, method = 'POST') => fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export default function Admin() {
  const { t, lang } = useLang();
  const loc = lang === 'ar' ? 'ar-SA' : 'en-GB';
  const [rs, setRs] = useState<R[]>([]);
  const [cs, setCs] = useState<C[]>([]);
  const [rf, setRf] = useState({ name: '', code: '', pin: '' });
  const [cf, setCf] = useState({ name: '', contactEmail: '' });
  const [rErr, setRErr] = useState('');
  const [cErr, setCErr] = useState('');
  const [created, setCreated] = useState<{ name: string; code: string; pin: string } | null>(null);

  const load = async () => {
    const [a, b] = await Promise.all([fetch('/api/admin/restaurants'), fetch('/api/companies')]);
    if (a.ok) setRs(await a.json());
    if (b.ok) setCs(await b.json());
  };
  useEffect(() => { load(); }, []);

  async function addRestaurant(e: React.FormEvent) {
    e.preventDefault();
    setRErr('');
    const r = await post('/api/admin/restaurants', rf);
    const j = await r.json();
    if (!r.ok) return setRErr(j.error);
    setCreated({ name: j.name, code: j.code, pin: rf.pin });
    setRf({ name: '', code: '', pin: '' });
    load();
  }

  async function resetPin(r: R) {
    const pin = prompt(t('New password for ' + r.name + ' (4-20 characters)', 'كلمة مرور جديدة (4-20 حرفاً)'));
    if (!pin) return;
    const res = await post('/api/admin/restaurants', { id: r.id, pin }, 'PATCH');
    if (!res.ok) return alert((await res.json()).error);
    setCreated({ name: r.name, code: r.code ?? r.id, pin });
  }

  async function payout(r: R) {
    const amount = prompt(t('Amount paid to ' + r.name + ' (SAR)', 'المبلغ المدفوع (ريال)'), r.payable);
    if (!amount) return;
    const note = prompt(t('Note (optional)', 'ملاحظة (اختياري)')) ?? '';
    const res = await post('/api/admin/settle', { restaurantId: r.id, amount, note });
    if (!res.ok) return alert((await res.json()).error);
    load();
  }

  async function addCompany(e: React.FormEvent) {
    e.preventDefault();
    setCErr('');
    const r = await post('/api/companies', cf);
    const j = await r.json();
    if (!r.ok) return setCErr(j.error);
    setCf({ name: '', contactEmail: '' });
    load();
  }

  async function editCompanyEmail(c: C) {
    const v = prompt(t('Contact email', 'البريد الإلكتروني'), c.contactEmail);
    if (v === null) return;
    const res = await post('/api/companies', { id: c.id, contactEmail: v }, 'PATCH');
    if (!res.ok) return alert((await res.json()).error);
    load();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-10 p-4">
      <Nav />
      <h1 className="text-2xl font-bold">{t('Admin', 'الإدارة')}</h1>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('Partner restaurants', 'المطاعم الشريكة')}</h2>
        <form onSubmit={addRestaurant} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-4">
          <div><label className="label">{t('Restaurant name', 'اسم المطعم')}</label><input className="input" required value={rf.name} onChange={(e) => setRf({ ...rf, name: e.target.value })} /></div>
          <div><label className="label">{t('Sign-in ID (optional)', 'رقم الدخول (اختياري)')}</label><input className="input" placeholder={t('auto: 1, 2, 3...', 'تلقائي: 1، 2، 3...')} value={rf.code} onChange={(e) => setRf({ ...rf, code: e.target.value })} /></div>
          <div><label className="label">{t('Password / PIN (4-20)', 'كلمة المرور (4-20)')}</label><input className="input" required minLength={4} maxLength={20} value={rf.pin} onChange={(e) => setRf({ ...rf, pin: e.target.value })} /></div>
          <div className="flex items-end"><button className="btn w-full">{t('Add restaurant', 'إضافة مطعم')}</button></div>
          {rErr && <p role="alert" className="text-bad sm:col-span-4">{rErr}</p>}
        </form>

        {created && (
          <div className="rounded-xl border-2 border-ok bg-ok/10 p-4">
            <div className="font-semibold">{t('Give this to the cashier at', 'أعطِ هذا للكاشير في')} {created.name}</div>
            <div className="mt-1 text-sm">{t('Page', 'الصفحة')}: <b dir="ltr">{typeof window !== 'undefined' ? window.location.origin : ''}/cashier</b></div>
            <div className="text-sm">{t('ID', 'الرقم')}: <b dir="ltr">{created.code}</b> &nbsp; {t('Password', 'كلمة المرور')}: <b dir="ltr">{created.pin}</b></div>
            <button className="btn-ghost mt-2 !py-1.5 text-sm" onClick={() => navigator.clipboard.writeText((typeof window !== 'undefined' ? window.location.origin : '') + '/cashier\nID: ' + created.code + '\nPassword: ' + created.pin)}><Copy size={14} />{t('Copy', 'نسخ')}</button>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b">{[t('Restaurant', 'المطعم'), t('Sign-in ID', 'رقم الدخول'), t('Hotel owes', 'المستحق للمطعم'), t('Recent payouts', 'آخر الدفعات'), ''].map((h, i) => <th key={i} className="p-3 text-start font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rs.map((r) => (
                <tr key={r.id} className="border-b align-top last:border-0">
                  <td className="p-3 font-medium">{r.name}</td>
                  <td className="p-3 font-mono" dir="ltr">{r.code ?? <span className="text-xs" title={r.id}>{r.id.slice(0, 8)}...</span>}</td>
                  <td className="p-3 font-bold tabular-nums">{r.payable} SAR</td>
                  <td className="p-3 text-xs">{r.settlements.length ? r.settlements.map((s, i) => <div key={i}>{new Date(s.at).toLocaleDateString(loc)} - {s.amount}{s.note ? ' - ' + s.note : ''}</div>) : '-'}</td>
                  <td className="flex flex-wrap gap-2 p-3">
                    <button className="btn-ghost !px-3 !py-1.5" onClick={() => payout(r)} disabled={Number(r.payable) <= 0}>{t('Record payout', 'تسجيل دفعة')}</button>
                    <button className="btn-ghost !px-3 !py-1.5" onClick={() => resetPin(r)}>{t('Reset password', 'تغيير كلمة المرور')}</button>
                  </td>
                </tr>
              ))}
              {!rs.length && <tr><td colSpan={5} className="p-6 text-center">{t('No restaurants yet.', 'لا توجد مطاعم بعد.')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('Companies', 'الشركات')}</h2>
        <form onSubmit={addCompany} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-3">
          <div><label className="label">{t('Company name', 'اسم الشركة')}</label><input className="input" required value={cf.name} onChange={(e) => setCf({ ...cf, name: e.target.value })} /></div>
          <div><label className="label">{t('Contact email', 'البريد الإلكتروني')}</label><input className="input" type="email" value={cf.contactEmail} onChange={(e) => setCf({ ...cf, contactEmail: e.target.value })} /></div>
          <div className="flex items-end"><button className="btn w-full">{t('Add company', 'إضافة شركة')}</button></div>
          {cErr && <p role="alert" className="text-bad sm:col-span-3">{cErr}</p>}
        </form>
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b">{[t('Company', 'الشركة'), t('Email', 'البريد'), t('Outstanding (active)', 'الرصيد النشط'), ''].map((h, i) => <th key={i} className="p-3 text-start font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {cs.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="p-3 font-medium">{c.name}</td>
                  <td className="p-3">{c.contactEmail || '-'}</td>
                  <td className="p-3 font-semibold tabular-nums">{c.outstanding}</td>
                  <td className="p-3"><button className="btn-ghost !px-3 !py-1.5" onClick={() => editCompanyEmail(c)}>{t('Edit email', 'تعديل البريد')}</button></td>
                </tr>
              ))}
              {!cs.length && <tr><td colSpan={4} className="p-6 text-center">{t('No companies yet.', 'لا توجد شركات بعد.')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
