'use client';
import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CalendarPlus, Copy, MessageCircle, Plus, RefreshCw, Search, Ban, Undo2 } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge, Field, Modal, Stat, useUI } from '@/components/ui';
import { api } from '@/lib/client';

type Co = { id: string; name: string };
type W = { id: string; guestName: string; roomOrRef: string; company: string; balance: string; initial: string; status: string; expiresAt: string };
type Tx = { id: string; at: string; type: string; amount: string; status: string; restaurant: string | null; reason: string | null; actor: string | null; reversed: boolean };
type Detail = { url: string; wallet: { id: string; guestName: string; roomOrRef: string; company: string; balance: string; initial: string; status: string; expiresAt: string; token: string }; transactions: Tx[] };

export default function Hotel() {
  const { t, lang } = useLang();
  const { confirm, prompt, toast } = useUI();
  const loc = lang === 'ar' ? 'ar-SA' : 'en-GB';
  const [companies, setCompanies] = useState<Co[]>([]);
  const [list, setList] = useState<{ wallets: W[]; totals: { company: string; passes: number; balance: string }[] }>({ wallets: [], totals: [] });
  const [view, setView] = useState<'active' | 'all'>('active');
  const [q, setQ] = useState('');
  const [f, setF] = useState({ companyId: '', guestName: '', roomOrRef: '', amount: '', days: 1, custom: '' });
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ url: string; qr: string; guest: string } | null>(null);
  const [sel, setSel] = useState<Detail | null>(null);
  const [mode, setMode] = useState<'link' | 'scan'>('link');
  const [qrs, setQrs] = useState({ link: '', scan: '' });
  const [phone, setPhone] = useState('');

  const load = useCallback(async () => { const r = await api(`/api/passes/list?status=${view}`); if (r.ok) setList(r.data); }, [view]);
  useEffect(() => { api('/api/companies?active=1').then((r) => r.ok && setCompanies(r.data)); }, []);
  useEffect(() => { load(); const i = setInterval(load, 20000); return () => clearInterval(i); }, [load]);

  const statusTone = (s: string) => (s === 'ACTIVE' ? 'ok' : s === 'SUSPENDED' ? 'bad' : 'muted') as 'ok' | 'bad' | 'muted';
  const statusLabel = (s: string) => ({ ACTIVE: t('Active', 'نشطة'), EXPIRED: t('Expired', 'منتهية'), SUSPENDED: t('Revoked', 'ملغاة') } as Record<string, string>)[s] ?? s;
  const typeLabel = (x: string) => ({ ISSUANCE: t('Credit added', 'إضافة رصيد'), REDEMPTION: t('Meal', 'وجبة'), EXPIRY_VOID: t('Voided', 'إبطال'), REVERSAL: t('Reversal', 'استرجاع') } as Record<string, string>)[x] ?? x;
  const wa = (url: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent((lang === 'ar' ? 'بطاقة وجباتك: ' : 'Your meal card: ') + url)}`;
  const shown = list.wallets.filter((w) => `${w.guestName} ${w.roomOrRef} ${w.company}`.toLowerCase().includes(q.trim().toLowerCase()));
  const totalCredit = list.totals.reduce((s, x) => s + Number(x.balance), 0);

  async function issue(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const body: Record<string, unknown> = { companyId: f.companyId, guestName: f.guestName, roomOrRef: f.roomOrRef, amount: f.amount };
    if (f.custom) body.expiresAt = new Date(f.custom).toISOString(); else body.days = f.days;
    const r = await api('/api/passes/create', { body }); setBusy(false);
    if (!r.ok) return toast(r.data.error, 'bad');
    setPhone(''); setIssued({ url: r.data.url, qr: await QRCode.toDataURL(r.data.url, { width: 420, margin: 1 }), guest: f.guestName });
    setF({ ...f, guestName: '', roomOrRef: '', amount: '', custom: '' }); load();
  }

  async function openRecord(id: string, keepMode = false) {
    const r = await api<Detail>(`/api/passes/detail?id=${id}`);
    if (!r.ok) return toast(t('Could not open this record', 'تعذر فتح السجل'), 'bad');
    setQrs({ link: await QRCode.toDataURL(r.data.url, { width: 420, margin: 1 }), scan: await QRCode.toDataURL(r.data.wallet.token, { width: 420, margin: 2, errorCorrectionLevel: 'M' }) });
    if (!keepMode) { setMode('link'); setPhone(''); }
    setSel(r.data);
  }

  async function act(action: 'TOPUP' | 'EXTEND' | 'REVOKE' | 'REPLACE_QR') {
    if (!sel) return; const id = sel.wallet.id; let amount: string | undefined;
    if (action === 'TOPUP') { const v = await prompt({ title: t('Top up', 'شحن'), label: t('Amount (SAR)', 'المبلغ (ريال)'), inputMode: 'decimal' }); if (!v) return; amount = v; }
    if (action === 'EXTEND') { const v = await prompt({ title: t('Extend expiry', 'تمديد الانتهاء'), label: t('Extra days', 'أيام إضافية'), defaultValue: '1', inputMode: 'numeric' }); if (!v) return; amount = v; }
    if (action === 'REVOKE' && !(await confirm({ title: t('Revoke this pass?', 'إلغاء هذه البطاقة؟'), message: t('The remaining balance is voided and the guest can no longer pay.', 'سيُبطل الرصيد المتبقي ولن يتمكن الضيف من الدفع.'), confirmText: t('Revoke', 'إلغاء البطاقة'), danger: true }))) return;
    if (action === 'REPLACE_QR' && !(await confirm({ title: t('Replace the QR code?', 'استبدال رمز QR؟'), message: t('A new QR is created. The old one stops working immediately, so share the new link with the guest.', 'سيُنشأ رمز جديد ويتوقف القديم فوراً، شارك الرابط الجديد مع الضيف.'), confirmText: t('Replace QR', 'استبدال الرمز') }))) return;
    const r = await api('/api/passes/adjust', { body: { id, action, amount } });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(action === 'REPLACE_QR' ? t('New QR created. The old one is disabled.', 'تم إنشاء رمز جديد وتعطيل القديم.') : t('Done', 'تم'));
    load(); openRecord(id, action !== 'REPLACE_QR');
  }

  async function voidTx(x: Tx) {
    if (!sel) return;
    if (!(await confirm({ title: t('Void this charge?', 'إلغاء هذه العملية؟'), message: t(`${x.amount} SAR at ${x.restaurant} goes back to the guest and is removed from the restaurant's balance.`, `يعود مبلغ ${x.amount} ريال (${x.restaurant}) إلى الضيف ويُخصم من رصيد المطعم.`), confirmText: t('Void charge', 'إلغاء العملية'), danger: true }))) return;
    const r = await api('/api/passes/reverse', { body: { txId: x.id } });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(r.data.restored ? t('Charge voided and credit returned', 'أُلغيت العملية وأُعيد الرصيد') : t('Charge voided. Credit not returned because the pass is no longer active.', 'أُلغيت العملية ولم يُعد الرصيد لأن البطاقة غير نشطة.'));
    load(); openRecord(sel.wallet.id, true);
  }

  return (
    <AppShell title={t('Reception', 'الاستقبال')} subtitle={t('Issue meal passes and look after guests’ credit.', 'أصدر بطاقات الوجبات وتابع أرصدة الضيوف.')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={t('Active passes', 'بطاقات نشطة')} value={list.totals.reduce((s, x) => s + x.passes, 0)} />
        <Stat label={t('Unspent credit', 'رصيد غير مستخدم')} value={totalCredit.toFixed(2)} unit="SAR" />
        <Stat label={t('Companies with credit', 'شركات لديها رصيد')} value={list.totals.length} />
      </div>

      <form onSubmit={issue} className="card space-y-4">
        <h2 className="text-lg font-bold">{t('Issue a meal pass', 'إصدار بطاقة وجبات')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('Company', 'الشركة')}>
            <select className="input" required value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })}>
              <option value="" disabled>{companies.length ? t('Select a company…', 'اختر الشركة…') : t('No companies yet', 'لا توجد شركات')}</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label={t('Guest name', 'اسم الضيف')}><input className="input" required value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} /></Field>
          <Field label={t('Room / ID', 'الغرفة / الهوية')}><input className="input" required value={f.roomOrRef} onChange={(e) => setF({ ...f, roomOrRef: e.target.value })} /></Field>
          <Field label={t('Meal credit (SAR)', 'رصيد الوجبات (ريال)')}><input className="input" required inputMode="decimal" pattern="[0-9]+(\.[0-9]{1,2})?" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        </div>
        {!companies.length && <p className="text-sm text-warn">{t('An administrator must add companies first (Administration → Companies).', 'يجب أن يضيف المدير الشركات أولاً (الإدارة ← الشركات).')}</p>}
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex gap-2">{[1, 2, 3].map((d) => <button type="button" key={d} onClick={() => setF({ ...f, days: d, custom: '' })} className={`btn-sm ${!f.custom && f.days === d ? 'btn' : 'btn-ghost'}`}>{d} {d === 1 ? t('day', 'يوم') : t('days', 'أيام')}</button>)}</div>
          <input type="datetime-local" className="input !w-auto" aria-label={t('Custom expiry', 'انتهاء مخصص')} value={f.custom} onChange={(e) => setF({ ...f, custom: e.target.value })} />
          <button className="btn ms-auto" disabled={busy || !f.companyId}>{busy ? '…' : t('Issue pass', 'إصدار البطاقة')}</button>
        </div>
      </form>

      <section className="card !p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 p-4">
          <h2 className="me-auto text-lg font-bold">{t('Pass records', 'سجل البطاقات')}</h2>
          <div className="relative w-full sm:w-72"><Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" /><input className="input !ps-9" placeholder={t('Search guest, room or company', 'ابحث بالضيف أو الغرفة أو الشركة')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="flex gap-2"><button className={`btn-sm ${view === 'active' ? 'btn' : 'btn-ghost'}`} onClick={() => setView('active')}>{t('Active', 'النشطة')}</button><button className={`btn-sm ${view === 'all' ? 'btn' : 'btn-ghost'}`} onClick={() => setView('all')}>{t('All records', 'كل السجلات')}</button></div>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr>{[t('Guest', 'الضيف'), t('Room/ID', 'الغرفة'), t('Company', 'الشركة'), t('Balance', 'الرصيد'), t('Status', 'الحالة'), t('Expires', 'ينتهي')].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {shown.map((w) => (
                <tr key={w.id} tabIndex={0} onClick={() => openRecord(w.id)} onKeyDown={(e) => e.key === 'Enter' && openRecord(w.id)} className="cursor-pointer hover:bg-ink/[.03] focus-visible:bg-ink/[.03]">
                  <td className="font-semibold">{w.guestName}</td><td>{w.roomOrRef}</td><td>{w.company}</td>
                  <td className="tabular-nums"><b>{w.balance}</b> <span className="text-ink/50">/ {w.initial}</span></td>
                  <td><Badge tone={statusTone(w.status)}>{statusLabel(w.status)}</Badge></td>
                  <td className="whitespace-nowrap text-ink/70">{new Date(w.expiresAt).toLocaleString(loc, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={6} className="py-10 text-center text-ink/50">{t('No records found.', 'لا توجد سجلات.')}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="border-t border-ink/10 p-3 text-xs text-ink/50">{t('Select a record to see its QR code, history and actions.', 'اختر سجلاً لعرض الرمز والسجل والإجراءات.')}</p>
      </section>

      {issued && (
        <Modal title={t('Pass ready', 'البطاقة جاهزة') + ' · ' + issued.guest} onClose={() => setIssued(null)}>
          <div className="space-y-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={issued.qr} alt="QR" className="mx-auto h-64 w-64" />
            <p className="text-sm text-ink/70">{t('The guest scans this with their phone camera to open their meal card.', 'يمسح الضيف الرمز بكاميرا هاتفه لفتح بطاقة الوجبات.')}</p>
            <div className="flex gap-2"><input readOnly className="input !text-xs" value={issued.url} onFocus={(e) => e.currentTarget.select()} /><button type="button" className="btn-ghost" onClick={() => { navigator.clipboard.writeText(issued.url); toast(t('Link copied', 'تم نسخ الرابط')); }}><Copy size={16} /></button></div>
            <div className="flex gap-2"><input className="input" inputMode="tel" placeholder={t('Guest phone, e.g. 9665…', 'رقم الضيف 9665…')} value={phone} onChange={(e) => setPhone(e.target.value)} /><a className="btn" href={wa(issued.url)} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a></div>
          </div>
        </Modal>
      )}

      {sel && (
        <Modal wide title={sel.wallet.guestName} onClose={() => setSel(null)}>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-ink/70">{sel.wallet.company} · {sel.wallet.roomOrRef}</div>
              <Badge tone={statusTone(sel.wallet.status)}>{statusLabel(sel.wallet.status)}</Badge>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="text-4xl font-bold tabular-nums">{sel.wallet.balance}<span className="ms-2 text-base font-medium text-ink/50">/ {sel.wallet.initial} SAR</span></div>
              <div className="text-sm text-ink/60">{t('Expires', 'ينتهي')}: {new Date(sel.wallet.expiresAt).toLocaleString(loc, { dateStyle: 'medium', timeStyle: 'short' })}</div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
              <div className="text-center">
                <div className="mb-2 inline-flex rounded-xl bg-ink/5 p-1">
                  <button className={`rounded-lg px-3 py-1 text-xs font-semibold ${mode === 'link' ? 'bg-white shadow-sm' : 'text-ink/60'}`} onClick={() => setMode('link')}>{t('Guest link', 'رابط الضيف')}</button>
                  <button className={`rounded-lg px-3 py-1 text-xs font-semibold ${mode === 'scan' ? 'bg-white shadow-sm' : 'text-ink/60'}`} onClick={() => setMode('scan')}>{t('Cashier code', 'رمز الكاشير')}</button>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mode === 'link' ? qrs.link : qrs.scan} alt="QR" className="mx-auto h-52 w-52 rounded-xl border border-ink/10" />
                <p className="mx-auto mt-1 max-w-[13rem] text-xs text-ink/50">{mode === 'link' ? t('Guest scans to open their card.', 'يمسحه الضيف لفتح بطاقته.') : t('The code the cashier scans to take payment.', 'الرمز الذي يمسحه الكاشير للدفع.')}</p>
              </div>
              <div className="space-y-3">
                <div className="flex gap-2"><input readOnly className="input !text-xs" value={sel.url} onFocus={(e) => e.currentTarget.select()} /><button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(sel.url); toast(t('Link copied', 'تم نسخ الرابط')); }}><Copy size={16} /></button></div>
                <div className="flex gap-2"><input className="input" inputMode="tel" placeholder={t('Guest phone, e.g. 9665…', 'رقم الضيف 9665…')} value={phone} onChange={(e) => setPhone(e.target.value)} /><a className="btn" href={wa(sel.url)} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a></div>
                {sel.wallet.status === 'ACTIVE' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button className="btn-ghost btn-sm" onClick={() => act('TOPUP')}><Plus size={14} />{t('Top up', 'شحن')}</button>
                    <button className="btn-ghost btn-sm" onClick={() => act('EXTEND')}><CalendarPlus size={14} />{t('Extend', 'تمديد')}</button>
                    <button className="btn-ghost btn-sm" onClick={() => act('REPLACE_QR')}><RefreshCw size={14} />{t('Replace QR', 'استبدال الرمز')}</button>
                    <button className="btn-danger btn-sm" onClick={() => act('REVOKE')}><Ban size={14} />{t('Revoke', 'إلغاء')}</button>
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold">{t('History', 'السجل')}</h3>
              <ul className="divide-y divide-ink/10 rounded-xl border border-ink/10">
                {sel.transactions.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-semibold">{typeLabel(x.type)}{x.restaurant ? ` · ${x.restaurant}` : ''} {x.reversed && <Badge tone="warn">{t('Voided', 'ملغاة')}</Badge>} {x.status === 'DECLINED' && <Badge tone="bad">{t('Declined', 'مرفوضة')}</Badge>}</div>
                      <div className="text-xs text-ink/50">{new Date(x.at).toLocaleString(loc, { dateStyle: 'medium', timeStyle: 'short' })}{x.actor ? ` · ${x.actor}` : ''}{x.reason ? ` · ${x.reason}` : ''}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`font-bold tabular-nums ${x.status === 'DECLINED' || x.reversed ? 'text-ink/40 line-through' : x.type === 'ISSUANCE' || x.type === 'REVERSAL' ? 'text-ok' : ''}`}>{x.type === 'ISSUANCE' || x.type === 'REVERSAL' ? '+' : x.type === 'REDEMPTION' && x.status === 'APPROVED' ? '−' : ''}{x.amount}</span>
                      {x.type === 'REDEMPTION' && x.status === 'APPROVED' && !x.reversed && <button className="btn-danger btn-sm" onClick={() => voidTx(x)}><Undo2 size={12} />{t('Void', 'إلغاء')}</button>}
                    </div>
                  </li>
                ))}
                {!sel.transactions.length && <li className="p-4 text-center text-sm text-ink/50">{t('No activity yet.', 'لا يوجد نشاط.')}</li>}
              </ul>
            </div>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
