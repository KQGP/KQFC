'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, LogOut, ScanLine, Undo2 } from 'lucide-react';
import { useLang, LangToggle } from '@/components/Lang';
import { Badge, Field, useUI } from '@/components/ui';
import { api } from '@/lib/client';

type Res = { status: 'APPROVED' | 'DECLINED'; amount: string; balanceAfter: string | null; guestName?: string; reason?: string; replay?: boolean; txId?: string };
type Row = { id: string; at: string; guest: string; amount: string; status: string; reason: string | null; reversed: boolean; canUndo: boolean };
type Ledger = { payable: string; todayTotal: string; rows: Row[] };

export default function Cashier() {
  const { t, lang } = useLang();
  const { confirm, toast } = useUI();
  const [shop, setShop] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [login, setLogin] = useState({ id: '', pin: '', remember: false });
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<'pay' | 'ledger'>('pay');
  const [phase, setPhase] = useState<'keypad' | 'scan' | 'result'>('keypad');
  const [amount, setAmount] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const idemKey = useRef('');

  useEffect(() => { api<{ name: string }>('/api/cashier/me').then((r) => { if (r.ok) setShop(r.data.name); setChecked(true); }); }, []);

  const beep = (ok: boolean) => {
    const ctx = audio.current; if (!ctx) return;
    const tone = (f: number, start: number, dur: number, type: OscillatorType) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.4, ctx.currentTime + start); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
      o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + dur);
    };
    if (ok) { tone(880, 0, 0.15, 'sine'); tone(1320, 0.15, 0.3, 'sine'); } else { tone(140, 0, 0.35, 'sawtooth'); tone(110, 0.4, 0.45, 'sawtooth'); }
    navigator.vibrate?.(ok ? 100 : [200, 100, 200]);
  };

  const doRedeem = useCallback(async (token: string) => {
    const r = await api<Res & { error?: string }>('/api/redeem', { body: { token, amount, idempotencyKey: idemKey.current } });
    if (r.status === 401) { setShop(null); setErr(r.data.error ?? 'Signed out'); return; }
    const j: Res = r.ok ? r.data : { status: 'DECLINED', amount, balanceAfter: null, reason: 'Network/server error - not charged' };
    setRes(j); setPhase('result'); beep(j.status === 'APPROVED');
  }, [amount]);

  useEffect(() => {
    if (phase !== 'scan') return;
    let stopped = false; let scanner: import('html5-qrcode').Html5Qrcode | null = null;
    (async () => {
      const { Html5Qrcode } = await import('html5-qrcode');
      scanner = new Html5Qrcode('reader');
      try {
        await scanner.start({ facingMode: 'environment' }, { fps: 12, qrbox: (w, h) => { const s = Math.min(w, h) * 0.8; return { width: s, height: s }; } },
          async (text) => { if (stopped) return; stopped = true; await scanner?.stop().catch(() => {}); doRedeem(text); }, () => {});
      } catch { setErr(t('Camera unavailable. Allow camera access and retry.', 'الكاميرا غير متاحة. اسمح بالوصول وأعد المحاولة.')); setPhase('keypad'); }
    })();
    return () => { stopped = true; scanner?.isScanning && scanner.stop().catch(() => {}); };
  }, [phase, doRedeem, t]);

  const loadLedger = useCallback(async () => { const r = await api<Ledger>('/api/cashier/ledger'); if (r.ok) setLedger(r.data); else if (r.status === 401) setShop(null); }, []);
  useEffect(() => { if (tab === 'ledger') loadLedger(); }, [tab, loadLedger]);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await api<{ name: string; error?: string }>('/api/cashier/login', { body: { restaurantId: login.id, pin: login.pin, remember: login.remember } });
    if (!r.ok) return setErr(r.data.error ?? 'Error');
    setShop(r.data.name); setLogin({ ...login, pin: '' });
  }
  const key = (k: string) => setAmount((a) => {
    if (k === 'del') return a.slice(0, -1);
    if (k === '.') return a.includes('.') ? a : (a || '0') + '.';
    if (a.includes('.') && a.split('.')[1].length >= 2) return a;
    return a.length >= 7 ? a : a + k;
  });
  const startScan = () => { audio.current ??= new AudioContext(); audio.current.resume(); idemKey.current = crypto.randomUUID(); setErr(''); setPhase('scan'); };
  const done = () => { setRes(null); setAmount(''); setPhase('keypad'); };

  async function undo(txId: string, amountText: string, afterUndo: () => void) {
    if (!(await confirm({ title: t('Undo this charge?', 'التراجع عن هذه العملية؟'), message: t(`${amountText} SAR goes back to the guest.`, `يعود مبلغ ${amountText} ريال إلى الضيف.`), confirmText: t('Undo charge', 'تراجع'), danger: true }))) return;
    const r = await api('/api/cashier/undo', { body: { txId } });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(t('Charge undone', 'تم التراجع عن العملية')); afterUndo();
  }

  if (!checked) return null;

  if (!shop) return (
    <main className="grid min-h-screen place-items-center bg-ink p-5">
      <div className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between"><div><div className="grid h-11 w-11 place-items-center rounded-xl border border-accent/60 bg-brand text-xl font-bold text-white">M</div></div><LangToggle /></div>
        <div><h1 className="text-2xl font-bold">{t('Cashier sign in', 'دخول الكاشير')}</h1><p className="text-sm text-ink/60">{t('Use the ID and password the hotel gave your restaurant.', 'استخدم الرقم وكلمة المرور التي زوّدك بها الفندق.')}</p></div>
        <form onSubmit={doLogin} className="space-y-3">
          <Field label={t('Restaurant ID', 'رقم المطعم')}><input className="input !py-3 text-lg" required autoCapitalize="off" autoComplete="username" value={login.id} onChange={(e) => setLogin({ ...login, id: e.target.value })} /></Field>
          <Field label={t('Password', 'كلمة المرور')}><input className="input !py-3 text-lg" type="password" required minLength={4} maxLength={20} autoComplete="current-password" value={login.pin} onChange={(e) => setLogin({ ...login, pin: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={login.remember} onChange={(e) => setLogin({ ...login, remember: e.target.checked })} />{t('Keep me signed in on this device (30 days)', 'ابقني مسجلاً على هذا الجهاز (30 يوماً)')}</label>
          {err && <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2 text-sm font-medium text-bad">{err}</p>}
          <button className="btn btn-lg w-full">{t('Sign in', 'دخول')}</button>
        </form>
      </div>
    </main>
  );

  if (phase === 'result' && res) {
    const ok = res.status === 'APPROVED';
    return (
      <main role="alert" className={`flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center text-white ${ok ? 'bg-ok' : 'bg-bad'}`}>
        <div className="grid h-24 w-24 place-items-center rounded-full bg-white/20 text-6xl font-bold">{ok ? '✓' : '✕'}</div>
        <div className="text-4xl font-extrabold tracking-tight">{ok ? t('APPROVED', 'تمت الموافقة') : t('DECLINED', 'مرفوض')}</div>
        {res.guestName && <div className="text-xl font-medium opacity-90">{res.guestName}</div>}
        {ok ? (<>
          <div className="text-6xl font-extrabold tabular-nums" dir="ltr">−{res.amount} <span className="text-2xl">SAR</span></div>
          <div className="text-xl">{t('Remaining', 'المتبقي')}: <b dir="ltr">{res.balanceAfter} SAR</b></div>
          {res.replay && <div className="rounded-full bg-white/20 px-4 py-1 text-sm font-semibold">{t('Duplicate scan: charged once', 'مسح مكرر: تم الخصم مرة واحدة')}</div>}
        </>) : <div className="max-w-sm text-2xl font-bold">{res.reason}</div>}
        <div className="mt-6 flex flex-col gap-3">
          <button onClick={done} className="rounded-2xl bg-white px-12 py-4 text-xl font-bold text-ink">{t('Next customer', 'العميل التالي')}</button>
          {ok && res.txId && <button onClick={() => undo(res.txId!, res.amount, done)} className="flex items-center justify-center gap-2 rounded-2xl border-2 border-white/60 px-12 py-3 text-base font-semibold"><Undo2 size={18} />{t('Wrong amount? Undo', 'مبلغ خاطئ؟ تراجع')}</button>}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-3 p-4">
      <header className="flex items-center justify-between rounded-2xl bg-ink p-3 text-white">
        <div className="flex items-center gap-2 font-bold"><span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/60 bg-brand text-sm">{shop.slice(0, 1)}</span>{shop}</div>
        <div className="flex items-center gap-2"><LangToggle /><button aria-label="Sign out" className="rounded-lg p-2 hover:bg-white/10" onClick={async () => { await fetch('/api/cashier/me', { method: 'DELETE' }); setShop(null); }}><LogOut size={18} /></button></div>
      </header>
      <nav className="grid grid-cols-2 gap-2 rounded-2xl bg-ink/5 p-1">
        {(['pay', 'ledger'] as const).map((k) => <button key={k} onClick={() => { setTab(k); if (phase === 'scan') setPhase('keypad'); }} className={`rounded-xl py-2.5 text-sm font-semibold ${tab === k ? 'bg-white shadow-sm' : 'text-ink/60'}`}>{k === 'pay' ? t('Charge', 'تحصيل') : t('Today', 'اليوم')}</button>)}
      </nav>

      {tab === 'pay' && phase === 'keypad' && (<>
        <div className="rounded-2xl bg-white p-5 text-end shadow-card" dir="ltr" aria-live="polite"><div className="text-xs font-semibold uppercase tracking-wide text-ink/50">{t('Meal amount', 'مبلغ الوجبة')}</div><div className="text-6xl font-extrabold tabular-nums">{amount || '0'}<span className="ms-2 text-xl font-semibold text-ink/50">SAR</span></div></div>
        {err && <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2 text-sm font-medium text-bad">{err}</p>}
        <div className="grid grid-cols-3 gap-2" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => <button key={k} onClick={() => key(k)} aria-label={k === 'del' ? 'Delete' : k} className="rounded-2xl bg-white py-5 text-3xl font-bold shadow-card transition active:scale-95 active:bg-ink/10">{k === 'del' ? <Delete className="mx-auto" /> : k}</button>)}
        </div>
        <button className="btn btn-lg mt-1 w-full" disabled={!(Number(amount) > 0)} onClick={startScan}><ScanLine />{t('Scan guest pass', 'مسح بطاقة الضيف')}</button>
      </>)}

      {tab === 'pay' && phase === 'scan' && (<>
        <div className="text-center text-4xl font-extrabold tabular-nums" dir="ltr">{amount} SAR</div>
        <div id="reader" className="overflow-hidden rounded-2xl bg-black" />
        <button className="btn-ghost w-full" onClick={() => setPhase('keypad')}>{t('Cancel', 'إلغاء')}</button>
      </>)}

      {tab === 'ledger' && ledger && (<>
        <div className="grid grid-cols-2 gap-2">
          <div className="card !p-4"><div className="text-xs font-semibold uppercase tracking-wide text-ink/50">{t('Today', 'اليوم')}</div><div className="text-2xl font-bold tabular-nums">{ledger.todayTotal}</div></div>
          <div className="card !p-4"><div className="text-xs font-semibold uppercase tracking-wide text-ink/50">{t('Owed by hotel', 'المستحق على الفندق')}</div><div className="text-2xl font-bold tabular-nums">{ledger.payable}</div></div>
        </div>
        <ul className="divide-y divide-ink/10 rounded-2xl bg-white shadow-card">
          {ledger.rows.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-2 p-3">
              <div className="min-w-0"><div className="truncate font-semibold">{x.guest} {x.reversed && <Badge tone="warn">{t('Undone', 'تم التراجع')}</Badge>}</div>
                <div className="text-xs text-ink/50">{new Date(x.at).toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}{x.reason ? ` · ${x.reason}` : ''}</div></div>
              <div className="flex items-center gap-2">
                <span className={`font-bold tabular-nums ${x.status === 'APPROVED' && !x.reversed ? 'text-ok' : 'text-ink/40 line-through'}`}>{x.amount}</span>
                {x.canUndo && <button className="btn-danger btn-sm" onClick={() => undo(x.id, x.amount, loadLedger)}><Undo2 size={12} />{t('Undo', 'تراجع')}</button>}
              </div>
            </li>
          ))}
          {!ledger.rows.length && <li className="p-6 text-center text-sm text-ink/50">{t('No meals scanned today.', 'لا توجد وجبات اليوم.')}</li>}
        </ul>
        <p className="text-center text-xs text-ink/40">{t('Undo is available for 10 minutes after a charge.', 'التراجع متاح لمدة 10 دقائق بعد العملية.')}</p>
      </>)}
    </main>
  );
}
