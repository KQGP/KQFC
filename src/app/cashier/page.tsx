'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, ScanLine, LogOut } from 'lucide-react';
import { useLang, LangToggle } from '@/components/Lang';

type Res = { status: 'APPROVED' | 'DECLINED'; amount: string; balanceAfter: string | null; guestName?: string; reason?: string; replay?: boolean };
type Ledger = { payable: string; todayTotal: string; rows: { id: string; at: string; guest: string; amount: string; status: string; reason: string | null }[] };

export default function Cashier() {
  const { t, lang } = useLang();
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

  useEffect(() => { fetch('/api/cashier/me').then(async (r) => { if (r.ok) setShop((await r.json()).name); setChecked(true); }); }, []);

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
    const r = await fetch('/api/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, amount, idempotencyKey: idemKey.current }) });
    if (r.status === 401) { setShop(null); return; }
    const j: Res = r.ok ? await r.json() : { status: 'DECLINED', amount, balanceAfter: null, reason: 'Network/server error - not charged' };
    setRes(j); setPhase('result'); beep(j.status === 'APPROVED');
  }, [amount]);

  // Camera scanner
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

  const loadLedger = async () => { const r = await fetch('/api/cashier/ledger'); if (r.ok) setLedger(await r.json()); };
  useEffect(() => { if (tab === 'ledger') loadLedger(); }, [tab]);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await fetch('/api/cashier/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ restaurantId: login.id, pin: login.pin, remember: login.remember }) });
    const j = await r.json(); if (!r.ok) return setErr(j.error); setShop(j.name); setLogin({ ...login, pin: '' });
  }
  const key = (k: string) => setAmount((a) => {
    if (k === 'del') return a.slice(0, -1);
    if (k === '.') return a.includes('.') || !a ? (a || '0.') : a + '.';
    if (a.includes('.') && a.split('.')[1].length >= 2) return a;
    return a.length >= 7 ? a : a + k;
  });
  const startScan = () => {
    audio.current ??= new AudioContext(); audio.current.resume();   // unlock audio on user gesture
    idemKey.current = crypto.randomUUID(); setErr(''); setPhase('scan');
  };
  const done = () => { setRes(null); setAmount(''); setPhase('keypad'); };

  if (!checked) return null;

  if (!shop) return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">{t('Cashier sign in', 'دخول الكاشير')}</h1><LangToggle /></div>
      <form onSubmit={doLogin} className="space-y-3">
        <div><label className="label">{t('Restaurant ID', 'رقم المطعم')}</label><input className="input" required autoCapitalize="off" value={login.id} onChange={(e) => setLogin({ ...login, id: e.target.value })} /></div>
        <div><label className="label">{t('Password / PIN', 'كلمة المرور / الرقم السري')}</label><input className="input text-center text-2xl" required type="password" minLength={4} maxLength={20} value={login.pin} onChange={(e) => setLogin({ ...login, pin: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={login.remember} onChange={(e) => setLogin({ ...login, remember: e.target.checked })} />{t('Keep me signed in on this device (30 days)', 'ابقني مسجلاً على هذا الجهاز (30 يوماً)')}</label>
        {err && <p role="alert" className="text-bad">{err}</p>}
        <button className="btn w-full">{t('Sign in', 'دخول')}</button>
      </form>
    </main>
  );

  if (phase === 'result' && res) {
    const ok = res.status === 'APPROVED';
    return (
      <main role="alert" className={`flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center text-white ${ok ? 'bg-ok' : 'bg-bad'}`}>
        <div className="text-7xl">{ok ? '✓' : '✕'}</div>
        <div className="text-3xl font-extrabold">{ok ? t('APPROVED', 'تمت الموافقة') : t('DECLINED', 'مرفوض')}</div>
        {res.guestName && <div className="text-xl">{res.guestName}</div>}
        {ok ? (<>
          <div className="text-5xl font-extrabold tabular-nums">−{res.amount} SAR</div>
          <div className="text-xl">{t('Remaining', 'المتبقي')}: {res.balanceAfter} SAR</div>
          {res.replay && <div className="rounded bg-white/20 px-3 py-1 text-sm">{t('Duplicate scan - charged once', 'مسح مكرر - تم الخصم مرة واحدة')}</div>}
        </>) : <div className="text-2xl font-bold">{res.reason}</div>}
        <button onClick={done} className="mt-6 rounded-xl bg-white px-10 py-4 text-xl font-bold text-ink">{t('Next customer', 'العميل التالي')}</button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-3 p-4">
      <header className="flex items-center justify-between">
        <div className="font-bold">{shop}</div>
        <div className="flex gap-2"><LangToggle /><button aria-label="Sign out" className="btn-ghost !px-3 !py-1.5" onClick={async () => { await fetch('/api/cashier/me', { method: 'DELETE' }); setShop(null); }}><LogOut size={16} /></button></div>
      </header>
      <nav className="grid grid-cols-2 gap-2">
        {(['pay', 'ledger'] as const).map((k) => <button key={k} onClick={() => { setTab(k); if (phase === 'scan') setPhase('keypad'); }} className={tab === k ? 'btn !py-2' : 'btn-ghost !py-2'}>{k === 'pay' ? t('Charge', 'تحصيل') : t('Ledger', 'السجل')}</button>)}
      </nav>

      {tab === 'pay' && phase === 'keypad' && (<>
        <div className="rounded-xl bg-white p-4 text-end text-5xl font-extrabold tabular-nums" dir="ltr" aria-live="polite">{amount || '0'} <span className="text-lg">SAR</span></div>
        {err && <p role="alert" className="text-bad">{err}</p>}
        <div className="grid grid-cols-3 gap-2" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => <button key={k} onClick={() => key(k)} aria-label={k === 'del' ? 'Delete' : k} className="rounded-xl bg-white py-5 text-3xl font-bold active:bg-ink/10">{k === 'del' ? <Delete className="mx-auto" /> : k}</button>)}
        </div>
        <button className="btn !py-5 text-xl" disabled={!(Number(amount) > 0)} onClick={startScan}><ScanLine />{t('Scan guest pass', 'مسح بطاقة الضيف')}</button>
      </>)}

      {tab === 'pay' && phase === 'scan' && (<>
        <div className="text-center text-3xl font-extrabold" dir="ltr">{amount} SAR</div>
        <div id="reader" className="overflow-hidden rounded-xl bg-black" />
        <button className="btn-ghost" onClick={() => setPhase('keypad')}>{t('Cancel', 'إلغاء')}</button>
      </>)}

      {tab === 'ledger' && ledger && (<>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white p-3"><div className="text-sm">{t('Today', 'اليوم')}</div><div className="text-2xl font-bold">{ledger.todayTotal}</div></div>
          <div className="rounded-xl bg-white p-3"><div className="text-sm">{t('Total owed by hotel', 'المستحق على الفندق')}</div><div className="text-2xl font-bold">{ledger.payable}</div></div>
        </div>
        <ul className="divide-y rounded-xl bg-white">
          {ledger.rows.map((x) => <li key={x.id} className="flex items-center justify-between p-3">
            <div><div className="font-medium">{x.guest}</div><div className="text-xs">{new Date(x.at).toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}{x.reason ? ` · ${x.reason}` : ''}</div></div>
            <div className={`font-bold tabular-nums ${x.status === 'APPROVED' ? 'text-ok' : 'text-bad line-through'}`}>{x.amount}</div></li>)}
          {!ledger.rows.length && <li className="p-4 text-center">{t('No meals scanned today.', 'لا توجد وجبات اليوم.')}</li>}
        </ul>
      </>)}
    </main>
  );
}
