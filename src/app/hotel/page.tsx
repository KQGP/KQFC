'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { MessageCircle, Plus, Ban } from 'lucide-react';
import { useLang, LangToggle } from '@/components/Lang';

type Co = { id: string; name: string };
type W = { id: string; token: string; guestName: string; roomOrRef: string; company: string; balance: string; initial: string; expiresAt: string };
type Tot = { company: string; passes: number; balance: string };
type Issued = { url: string; qr: string; guest: string };

export default function Hotel() {
  const { t, lang } = useLang();
  const [companies, setCompanies] = useState<Co[]>([]);
  const [list, setList] = useState<{ wallets: W[]; totals: Tot[] }>({ wallets: [], totals: [] });
  const [f, setF] = useState({ companyName: '', guestName: '', roomOrRef: '', amount: '', days: 1, custom: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [issued, setIssued] = useState<Issued | null>(null);
  const [phone, setPhone] = useState('');

  const load = async () => setList(await (await fetch('/api/passes/list')).json());
  useEffect(() => { fetch('/api/companies').then((r) => r.json()).then((c: Co[]) => setCompanies(c)); load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const body: any = { companyName: f.companyName, guestName: f.guestName, roomOrRef: f.roomOrRef, amount: f.amount };
    if (f.custom) body.expiresAt = new Date(f.custom).toISOString(); else body.days = f.days;
    const r = await fetch('/api/passes/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    setIssued({ url: j.url, qr: await QRCode.toDataURL(j.url, { width: 360, margin: 1 }), guest: f.guestName });
    setF({ ...f, guestName: '', roomOrRef: '', amount: '', custom: '' }); load();
  }
  async function adjust(id: string, action: 'TOPUP' | 'REVOKE') {
    let amount: string | undefined;
    if (action === 'TOPUP') { amount = prompt(t('Top-up amount (SAR)', 'مبلغ الشحن (ريال)')) ?? ''; if (!amount) return; }
    else if (!confirm(t('Revoke this pass and void its balance?', 'إلغاء البطاقة وإبطال رصيدها؟'))) return;
    const r = await fetch('/api/passes/adjust', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action, amount }) });
    if (!r.ok) alert((await r.json()).error); load();
  }
  const waLink = issued ? `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent((lang === 'ar' ? 'بطاقة وجباتك: ' : 'Your meal card: ') + issued.url)}` : '#';

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4">
      <header className="flex items-center justify-between"><h1 className="text-2xl font-bold">{t('Reception', 'الاستقبال')}</h1><LangToggle /></header>

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={submit} className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">{t('Issue a meal pass', 'إصدار بطاقة وجبات')}</h2>
          <div><label className="label">{t('Company', 'الشركة')}</label>
            <input className="input" required list="company-list" autoComplete="off" value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} />
            <datalist id="company-list">{companies.map((c) => <option key={c.id} value={c.name} />)}</datalist></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{t('Guest name', 'اسم الضيف')}</label><input className="input" required value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} /></div>
            <div><label className="label">{t('Room / ID', 'الغرفة / الهوية')}</label><input className="input" required value={f.roomOrRef} onChange={(e) => setF({ ...f, roomOrRef: e.target.value })} /></div>
          </div>
          <div><label className="label">{t('Meal credit (SAR)', 'رصيد الوجبات (ريال)')}</label><input className="input" required inputMode="decimal" pattern="[0-9]+(\.[0-9]{1,2})?" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></div>
          <div><span className="label">{t('Stay duration', 'مدة الإقامة')}</span>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((d) => <button type="button" key={d} onClick={() => setF({ ...f, days: d, custom: '' })} className={!f.custom && f.days === d ? 'btn !py-2' : 'btn-ghost !py-2'}>{d} {d === 1 ? t('Day', 'يوم') : t('Days', 'أيام')}</button>)}
              <input type="datetime-local" className="input !w-auto" value={f.custom} onChange={(e) => setF({ ...f, custom: e.target.value })} aria-label={t('Custom expiry', 'انتهاء مخصص')} />
            </div></div>
          {err && <p role="alert" className="text-bad">{err}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? '…' : t('Issue pass', 'إصدار البطاقة')}</button>
        </form>

        {issued ? (
          <div className="space-y-3 rounded-xl bg-white p-4 text-center shadow-sm">
            <h2 className="text-lg font-semibold">{t('Pass ready for', 'البطاقة جاهزة لـ')} {issued.guest}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={issued.qr} alt="Onboarding QR" className="mx-auto h-72 w-72" />
            <p className="text-sm">{t('Guest scans this with their phone camera.', 'يمسح الضيف الرمز بكاميرا هاتفه.')}</p>
            <input className="input" inputMode="tel" placeholder={t('Guest phone with country code, e.g. 9665…', 'رقم الضيف مع رمز الدولة 9665…')} value={phone} onChange={(e) => setPhone(e.target.value)} />
            <a className="btn w-full" href={waLink} target="_blank" rel="noreferrer"><MessageCircle size={18} />{t('Send via WhatsApp', 'إرسال عبر واتساب')}</a>
          </div>
        ) : <div className="hidden md:block" />}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('Totals by company', 'الإجماليات حسب الشركة')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.totals.map((x) => <div key={x.company} className="rounded-xl bg-white p-4 shadow-sm"><div className="font-semibold">{x.company}</div><div className="text-sm">{x.passes} {t('active passes', 'بطاقة نشطة')}</div><div className="text-2xl font-bold">{x.balance} <span className="text-sm font-medium">SAR</span></div></div>)}
          {!list.totals.length && <p>{t('No active passes yet. Issue the first one above.', 'لا توجد بطاقات نشطة. أصدر أول بطاقة من الأعلى.')}</p>}
        </div>
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-start text-sm">
            <thead><tr className="border-b text-start">{[t('Guest', 'الضيف'), t('Room/ID', 'الغرفة'), t('Company', 'الشركة'), t('Balance', 'الرصيد'), t('Expires', 'ينتهي'), ''].map((h, i) => <th key={i} className="p-3 text-start font-semibold">{h}</th>)}</tr></thead>
            <tbody>{list.wallets.map((w) => (
              <tr key={w.id} className="border-b last:border-0">
                <td className="p-3">{w.guestName}</td><td className="p-3">{w.roomOrRef}</td><td className="p-3">{w.company}</td>
                <td className="p-3 font-semibold">{w.balance} / {w.initial}</td><td className="p-3">{new Date(w.expiresAt).toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-GB')}</td>
                <td className="flex gap-2 p-3"><button className="btn-ghost !px-3 !py-1.5" onClick={() => adjust(w.id, 'TOPUP')}><Plus size={16} />{t('Top up', 'شحن')}</button><button className="btn-ghost !px-3 !py-1.5 text-bad" onClick={() => adjust(w.id, 'REVOKE')}><Ban size={16} />{t('Revoke', 'إلغاء')}</button></td>
              </tr>))}</tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
