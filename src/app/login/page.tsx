'use client';
import { useState } from 'react';
import { useLang, LangToggle } from '@/components/Lang';

export default function Login() {
  const { t } = useLang();
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password, remember }) });
    if (!r.ok) { setErr((await r.json()).error); setBusy(false); return; }
    const next = new URLSearchParams(window.location.search).get('next') ?? '/hotel';
    window.location.href = next.startsWith('/') && !next.startsWith('//') ? next : '/hotel';
  }

  return (
    <main className="mx-auto max-w-sm space-y-4 p-6 pt-16">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">{t('Staff sign in', 'دخول الموظفين')}</h1><LangToggle /></div>
      <p className="text-sm">{t('For reception, admin and reports. Restaurant cashiers sign in on the cashier page with their own ID and password.', 'للاستقبال والإدارة والتقارير. يدخل كاشير المطعم من صفحة الكاشير برقمه وكلمة مروره.')}</p>
      <form onSubmit={submit} className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
        <div><label className="label" htmlFor="pw">{t('Password', 'كلمة المرور')}</label>
          <input id="pw" className="input" type="password" required autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{t('Keep me signed in for 30 days', 'ابقني مسجلاً لمدة 30 يوماً')}</label>
        {err && <p role="alert" className="text-bad">{err}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? '…' : t('Sign in', 'دخول')}</button>
      </form>
      <p className="text-center text-sm"><a className="underline" href="/cashier">{t('Cashier? Sign in here', 'كاشير؟ سجّل الدخول هنا')}</a></p>
    </main>
  );
}
