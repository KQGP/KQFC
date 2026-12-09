'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useLang, LangToggle } from '@/components/Lang';

type S = { balance: string; status: string; expiresAt: string };

function countdown(to: string, t: (a: string, b: string) => string) {
  const ms = new Date(to).getTime() - Date.now();
  if (ms <= 0) return t('Expired', 'منتهية');
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60;
  return `${d ? d + t('d ', 'ي ') : ''}${h}${t('h ', 'س ')}${m}${t('m', 'د')}`;
}

export default function PassCard({ token, hotel, guest, company, initial, apple, google }: { token: string; hotel: string; guest: string; company: string; initial: S; apple: boolean; google: boolean }) {
  const { t } = useLang();
  const [s, setS] = useState<S>(initial);
  const [qr, setQr] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { QRCode.toDataURL(token, { width: 400, margin: 2, errorCorrectionLevel: 'M' }).then(setQr); }, [token]);
  useEffect(() => {
    const poll = async () => { const r = await fetch(`/api/passes/${token}/state`, { cache: 'no-store' }); if (r.ok) setS(await r.json()); };
    const a = setInterval(poll, 10000), b = setInterval(() => tick((n) => n + 1), 30000);
    return () => { clearInterval(a); clearInterval(b); };
  }, [token]);
  const dead = s.status !== 'ACTIVE';

  return (
    <main className="mx-auto max-w-sm space-y-4 p-4">
      <div className="flex justify-end"><LangToggle /></div>
      <section className="overflow-hidden rounded-2xl bg-[#0f3438] p-5 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-lg font-bold">
            {/* Replace with your logo: put /public/logo.png and use <img src="/logo.png" /> */}
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15">{hotel.slice(0, 1)}</span>{hotel}
          </span>
        </div>
        <div className="mt-5 text-sm text-white/70">{company}</div>
        <div className="text-xl font-semibold">{guest}</div>
        <div className="mt-4 text-5xl font-bold tabular-nums">{s.balance} <span className="text-lg font-medium">SAR</span></div>
        <div className="mt-1 text-sm text-white/70">{dead ? (s.status === 'SUSPENDED' ? t('Pass suspended', 'البطاقة موقوفة') : t('Pass expired', 'البطاقة منتهية')) : `${t('Expires in', 'تنتهي خلال')} ${countdown(s.expiresAt, t)}`}</div>
        <div className={`mt-5 rounded-xl bg-white p-3 ${dead ? 'opacity-30' : ''}`}>{qr && /* eslint-disable-next-line @next/next/no-img-element */ <img src={qr} alt="Meal pass QR" className="mx-auto h-56 w-56" />}</div>
        <p className="mt-2 text-center text-xs text-white/70">{t('Show this code to the cashier', 'أظهر هذا الرمز للكاشير')}</p>
      </section>
      <div className="space-y-2">
        {apple && <a className="btn w-full !bg-black" href={`/api/passes/${token}/pkpass`}>{t('Add to Apple Wallet', 'أضف إلى Apple Wallet')}</a>}
        {google && <a className="btn w-full !bg-[#1a73e8]" href={`/api/passes/${token}/google`}>{t('Add to Google Wallet', 'أضف إلى Google Wallet')}</a>}
      </div>
    </main>
  );
}
