'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { MessageCircle, Plus, Ban, CalendarPlus, X, Copy, Search, RefreshCw } from 'lucide-react';
import { useLang } from '@/components/Lang';
import Nav from '@/components/Nav';

type Co = { id: string; name: string };
type W = { id: string; guestName: string; roomOrRef: string; company: string; balance: string; initial: string; status: string; expiresAt: string };
type Tot = { company: string; passes: number; balance: string };
type Issued = { url: string; qr: string; guest: string };
type Detail = {
  url: string;
  wallet: { id: string; token: string; guestName: string; roomOrRef: string; company: string; balance: string; initial: string; status: string; expiresAt: string };
  transactions: { id: string; at: string; type: string; amount: string; status: string; restaurant: string | null; reason: string | null }[];
};

export default function Hotel() {
  const { t, lang } = useLang();
  const loc = lang === 'ar' ? 'ar-SA' : 'en-GB';
  const [companies, setCompanies] = useState<Co[]>([]);
  const [list, setList] = useState<{ wallets: W[]; totals: Tot[] }>({ wallets: [], totals: [] });
  const [view, setView] = useState<'active' | 'all'>('active');
  const [q, setQ] = useState('');
  const [f, setF] = useState({ companyName: '', guestName: '', roomOrRef: '', amount: '', days: 1, custom: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [issued, setIssued] = useState<Issued | null>(null);
  const [phone, setPhone] = useState('');
  const [sel, setSel] = useState<Detail | null>(null);
  const [mode, setMode] = useState<'link' | 'scan'>('link');
  const [qrLink, setQrLink] = useState('');
  const [qrScan, setQrScan] = useState('');
  const [copied, setCopied] = useState(false);

  const load = async () => { const r = await fetch(`/api/passes/list?status=${view}`); if (r.ok) setList(await r.json()); };
  useEffect(() => { fetch('/api/companies').then((r) => r.json()).then((c: Co[]) => setCompanies(c)); }, []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && setSel(null); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const body: any = { companyName: f.companyName, guestName: f.guestName, roomOrRef: f.roomOrRef, amount: f.amount };
    if (f.custom) body.expiresAt = new Date(f.custom).toISOString(); else body.days = f.days;
    const r = await fetch('/api/passes/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    setIssued({ url: j.url, qr: await QRCode.toDataURL(j.url, { width: 360, margin: 1 }), guest: f.guestName });
    setF({ ...f, guestName: '', roomOrRef: '', amount: '', custom: '' });
    load(); fetch('/api/companies').then((r) => r.json()).then(setCompanies);
  }

  async function openRecord(id: string) {
    const r = await fetch(`/api/passes/detail?id=${id}`);
    if (!r.ok) return;
    const d: Detail = await r.json();
    setQrLink(await QRCode.toDataURL(d.url, { width: 360, margin: 1 }));
    setQrScan(await QRCode.toDataURL(d.wallet.token, { width: 360, margin: 2, errorCorrectionLevel: 'M' }));
    setSel((prev) => { if (!prev || prev.wallet.id !== id) { setMode('link'); setPhone(''); setCopied(false); } return d; });
  }

  async function adjust(id: string, action: 'TOPUP' | 'REVOKE' | 'EXTEND') {
    let amount: string | undefined;
    if (action === 'TOPUP') { amount = prompt(t('Top-up amount (SAR)', 'مبلغ الشحن (ريال)')) ?? ''; if (!amount) return; }
    else if (action === 'EXTEND') { amount = prompt(t('Extend by how many days?', 'تمديد كم يوماً؟'), '1') ?? ''; if (!amount) return; }
    else if (!confirm(t('Revoke this pass and void its balance?', 'إلغاء البطاقة وإبطال رصيدها؟'))) return;
    const r = await fetch('/api/passes/adjust', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action, amount }) });
    if (!r.ok) { alert((await r.json()).error); return; }
    load(); if (sel?.wallet.id === id) openRecord(id);
  }

  async function regenerateQR() {
    if (!sel) return;
    if (!confirm(t('Regenerate QR code? Old QR will stop working.', 'إعادة إنشاء رمز QR؟ سيتوقف الرمز القديم عن العمل.'))) return;
    const r = await fetch('/api/passes/regenerate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sel.wallet.id }) });
    const j = await r.json();
    if (!r.ok) return alert(j.error || 'Failed');
    await openRecord(sel.wallet.id);
    load();
  }

  const statusLabel = (s: string) => ({ ACTIVE: t('Active', 'نشطة'), EXPIRED: t('Expired', 'منتهية'), SUSPENDED: t('Revoked', 'ملغاة') } as Record<string, string>)[s] ?? s;
  const statusCls = (s: string) => (s === 'ACTIVE' ? 'bg-ok/15 text-ok' : s === 'EXPIRED' ? 'bg-ink/10' : 'bg-bad/15 text-bad');
  const typeLabel = (x: string) => ({ ISSUANCE: t('Credit added', 'إضافة رصيد'), REDEMPTION: t('Meal', 'وجبة'), EXPIRY_VOID: t('Voided', 'إبطال') } as Record<string, string>)[x] ?? x;
  const wa = (url: string, ph: string) => `https://wa.me/${ph.replace(/\D/g, '')}?text=${encodeURIComponent((lang === 'ar' ? 'بطاقة وجباتك: ' : 'Your meal card: ') + url)}`;
  const shown = list.wallets.filter((w) => `${w.guestName} ${w.roomOrRef} ${w.company}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4">
      <Nav />
      <h1 className="text-2xl font-bold">{t('Reception', 'الاستقبال')}</h1>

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

        {issued && (
          <div className="space-y-3 rounded-xl bg-white p-4 text-center shadow-sm">
            <h2 className="text-lg font-semibold">{t('Pass ready for', 'البطاقة جاهزة لـ')} {issued.guest}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={issued.qr} alt="Onboarding QR" className="mx-auto h-72 w-72" />
            <p className="text-sm">{t('Guest scans this with their phone camera.', 'يمسح الضيف الرمز بكاميرا هاتفه.')}</p>
            <input className="input" inputMode="tel" placeholder={t('Guest phone with country code, e.g. 9665…', 'رقم الضيف مع رمز الدولة 9665…')} value={phone} onChange={(e) => setPhone(e.target.value)} />
            <a className="btn w-full" href={wa(issued.url, phone)} target="_blank" rel="noreferrer"><MessageCircle size={18} />{t('Send via WhatsApp', 'إرسال عبر واتساب')}</a>
          </div>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('Active credit by company', 'الرصيد النشط حسب الشركة')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.totals.map((x) => <div key={x.company} className="rounded-xl bg-white p-4 shadow-sm"><div className="font-semibold">{x.company}</div><div className="text-sm">{x.passes} {t('active passes', 'بطاقة نشطة')}</div><div className="text-2xl font-bold">{x.balance} <span className="text-sm font-medium">SAR</span></div></div>)}
          {!list.totals.length && <p>{t('No active passes yet. Issue the first one above.', 'لا توجد بطاقات نشطة. أصدر أول بطاقة من الأعلى.')}</p>}
        </div>

        <h2 className="pt-4 text-lg font-semibold">{t('Pass records', 'سجل البطاقات')}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 opacity-50" />
            <input className="input !ps-9" placeholder={t('Search guest, room or company', 'ابحث بالضيف أو الغرفة أو الشركة')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className={view === 'active' ? 'btn !py-2' : 'btn-ghost !py-2'} onClick={() => setView('active')}>{t('Active', 'النشطة')}</button>
          <button className={view === 'all' ? 'btn !py-2' : 'btn-ghost !py-2'} onClick={() => setView('all')}>{t('All records', 'كل السجلات')}</button>
        </div>
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b">{[t('Guest', 'الضيف'), t('Room/ID', 'الغرفة'), t('Company', 'الشركة'), t('Balance', 'الرصيد'), t('Status', 'الحالة'), t('Expires', 'ينتهي')].map((h) => <th key={h} className="p-3 text-start font-semibold">{h}</th>)}</tr></thead>
            <tbody>{shown.map((w) => (
              <tr key={w.id} tabIndex={0} onClick={() => openRecord(w.id)} onKeyDown={(e) => e.key === 'Enter' && openRecord(w.id)} className="cursor-pointer border-b last:border-0 hover:bg-ink/5 focus-visible:bg-ink/5">
                <td className="p-3 font-medium">{w.guestName}</td><td className="p-3">{w.roomOrRef}</td><td className="p-3">{w.company}</td>
                <td className="p-3 font-semibold tabular-nums">{w.balance} / {w.initial}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusCls(w.status)}`}>{statusLabel(w.status)}</span></td>
                <td className="p-3">{new Date(w.expiresAt).toLocaleString(loc)}</td>
              </tr>))}
              {!shown.length && <tr><td colSpan={6} className="p-6 text-center">{t('No records found.', 'لا توجد سجلات.')}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-sm opacity-70">{t('Select a record to see its QR code, history and actions.', 'اختر سجلاً لعرض الرمز والسجل والإجراءات.')}</p>
      </section>

      {sel && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={() => setSel(null)}>
          <div className="my-8 w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xl font-bold">{sel.wallet.guestName}</div>
                <div className="text-sm">{sel.wallet.company} · {sel.wallet.roomOrRef}</div>
              </div>
              <button aria-label={t('Close', 'إغلاق')} className="btn-ghost !p-2" onClick={() => setSel(null)}><X size={18} /></button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl font-bold tabular-nums">{sel.wallet.balance} <span className="text-base font-medium">/ {sel.wallet.initial} SAR</span></span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusCls(sel.wallet.status)}`}>{statusLabel(sel.wallet.status)}</span>
            </div>
            <div className="text-sm">{t('Expires', 'ينتهي')}: {new Date(sel.wallet.expiresAt).toLocaleString(loc)}</div>

            <div className="flex gap-2">
              <button className={mode === 'link' ? 'btn !py-2' : 'btn-ghost !py-2'} onClick={() => setMode('link')}>{t('Guest link QR', 'رمز رابط الضيف')}</button>
              <button className={mode === 'scan' ? 'btn !py-2' : 'btn-ghost !py-2'} onClick={() => setMode('scan')}>{t('Cashier scan code', 'رمز مسح الكاشير')}</button>
            </div>
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mode === 'link' ? qrLink : qrScan} alt="QR" className="mx-auto h-64 w-64" />
              <p className="mt-1 text-xs opacity-70">{mode === 'link' ? t('The guest scans this with their phone camera to open their card.', 'يمسحه الضيف بالكاميرا لفتح بطاقته.') : t('This is the code the cashier scans to take payment.', 'هذا الرمز الذي يمسحه الكاشير للدفع.')}</p>
            </div>
            <div className="flex gap-2">
              <input readOnly className="input !py-2 text-xs" value={sel.url} onFocus={(e) => e.currentTarget.select()} />
              <button className="btn-ghost !px-3" onClick={() => { navigator.clipboard.writeText(sel.url); setCopied(true); }}><Copy size={16} />{copied ? t('Copied', 'تم النسخ') : t('Copy', 'نسخ')}</button>
            </div>
            <div className="flex gap-2">
              <input className="input !py-2" inputMode="tel" placeholder={t('Guest phone, e.g. 9665…', 'رقم الضيف 9665…')} value={phone} onChange={(e) => setPhone(e.target.value)} />
              <a className="btn !px-3" href={wa(sel.url, phone)} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>
            </div>

            <div className="flex flex-wrap gap-2">
              {sel.wallet.status === 'ACTIVE' && (
                <>
                  <button className="btn-ghost" onClick={() => adjust(sel.wallet.id, 'TOPUP')}><Plus size={16} />{t('Top up', 'شحن')}</button>
                  <button className="btn-ghost" onClick={() => adjust(sel.wallet.id, 'EXTEND')}><CalendarPlus size={16} />{t('Extend', 'تمديد')}</button>
                  <button className="btn-ghost text-bad" onClick={() => adjust(sel.wallet.id, 'REVOKE')}><Ban size={16} />{t('Revoke', 'إلغاء')}</button>
                </>
              )}
              <button className="btn-ghost" onClick={regenerateQR}><RefreshCw size={16} />{t('Regenerate QR', 'إعادة إنشاء QR')}</button>
            </div>

            <div>
              <h3 className="mb-1 font-semibold">{t('History', 'السجل')}</h3>
              <ul className="divide-y rounded-lg border">
                {sel.transactions.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-2 p-2 text-sm">
                    <div><div className="font-medium">{typeLabel(x.type)}{x.restaurant ? ` · ${x.restaurant}` : ''}</div>
                      <div className="text-xs opacity-70">{new Date(x.at).toLocaleString(loc)}{x.reason ? ` · ${x.reason}` : ''}</div></div>
                    <div className={`font-bold tabular-nums ${x.status === 'DECLINED' ? 'text-bad line-through' : x.type === 'REDEMPTION' || x.type === 'EXPIRY_VOID' ? '' : 'text-ok'}`}>{x.type === 'ISSUANCE' ? '+' : x.type === 'REDEMPTION' && x.status === 'APPROVED' ? '−' : ''}{x.amount}</div>
                  </li>))}
                {!sel.transactions.length && <li className="p-3 text-center text-sm">{t('No activity yet.', 'لا يوجد نشاط.')}</li>}
              </ul>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
