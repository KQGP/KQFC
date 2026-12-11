'use client';
import { useEffect, useState } from 'react';
import { Copy, Download, Send, Share2 } from 'lucide-react';
import { useLang } from './Lang';
import { BusyButton, useUI } from './ui';
import { api } from '@/lib/client';
import { cleanEmail, isEmail, normalizePhone } from '@/lib/contact';

export type SendTarget = { id: string; token: string; url: string; guest: string; balance: string; expiresAt: string; phone: string | null; email: string | null };

/** Send the guest their QR + link: WhatsApp (opens with the message ready) and/or email (sent automatically with the QR attached). */
export default function SendPanel({ target, hotel, emailEnabled, onSaved }: { target: SendTarget; hotel: string; emailEnabled: boolean; onSaved?: () => void }) {
  const { t } = useLang();
  const { toast } = useUI();
  const [phone, setPhone] = useState(target.phone ?? '');
  const [email, setEmail] = useState(target.email ?? '');
  const [save, setSave] = useState(true);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const qrPath = `/api/passes/${target.token}/qr`;

  useEffect(() => { setPhone(target.phone ?? ''); setEmail(target.email ?? ''); }, [target.id, target.phone, target.email]);
  // Load the QR image up front so "Share image" can run straight from the tap (browsers require that).
  useEffect(() => {
    let live = true; setFile(null);
    fetch(qrPath).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (live && b) setFile(new File([b], 'meal-pass-qr.png', { type: 'image/png' })); }).catch(() => {});
    return () => { live = false; };
  }, [qrPath]);

  const when = (loc: string) => new Date(target.expiresAt).toLocaleString(loc, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' });
  const message = `${hotel}\nHello ${target.guest}, your meal card is ready.\nمرحباً ${target.guest}، بطاقة وجباتك جاهزة.\n\nBalance / الرصيد: ${target.balance} SAR\nValid until / صالحة حتى: ${when('en-GB')}\n\n${target.url}`;

  const p = phone.trim() ? normalizePhone(phone) : null;
  const e = cleanEmail(email);
  const changed = (p ?? null) !== (target.phone ?? null) || (e || null) !== (target.email ?? null);
  const canShare = typeof navigator !== 'undefined' && !!file && !!navigator.canShare && navigator.canShare({ files: [file] });

  function send() {
    if (!phone.trim() && !e) return toast(t('Enter a WhatsApp number or an email first.', 'أدخل رقم واتساب أو بريداً إلكترونياً أولاً.'), 'bad');
    if (phone.trim() && !p) return toast(t('That WhatsApp number does not look valid.', 'رقم الواتساب غير صحيح.'), 'bad');
    if (e && !isEmail(e)) return toast(t('That email address does not look valid.', 'البريد الإلكتروني غير صحيح.'), 'bad');
    const sendEmail = !!e && emailEnabled;
    if (e && !emailEnabled) { toast(t('Email is not set up yet, so it was skipped.', 'البريد غير مفعّل بعد، لذا تم تخطيه.'), 'bad'); if (!p) return; }
    // Open WhatsApp first, straight from the tap, so the browser does not block the new window.
    if (p) window.open(`https://wa.me/${p}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    void deliver(p, sendEmail ? e : null);
  }

  async function deliver(pp: string | null, ee: string | null) {
    setBusy(true);
    if (save && changed) {
      const r = await api('/api/passes/contact', { body: { id: target.id, phone: phone.trim() ? phone : '', email } });
      r.ok ? onSaved?.() : toast(r.data.error, 'bad');
    }
    if (pp) void api('/api/passes/send', { body: { id: target.id, channel: 'whatsapp', to: pp } });
    if (ee) {
      const r = await api('/api/passes/send', { body: { id: target.id, channel: 'email', to: ee } });
      r.ok ? toast(t(`Email sent to ${ee}`, `تم إرسال البريد إلى ${ee}`)) : toast(r.data.error, 'bad');
    } else if (pp) toast(t('WhatsApp opened. Press send there to deliver it.', 'فُتح واتساب. اضغط إرسال هناك لتسليمها.'));
    setBusy(false);
  }

  async function share() {
    if (!file) return;
    try { await navigator.share({ files: [file], text: message }); } catch (err: any) { if (err?.name !== 'AbortError') toast(t('Sharing is not available here. Use “QR image” and attach it.', 'المشاركة غير متاحة هنا. استخدم "صورة الرمز" وأرفقها.'), 'bad'); }
  }

  return (
    <div className="space-y-3 rounded-xl border border-ink/10 p-3 text-start">
      <div className="text-sm font-bold">{t('Send to the guest', 'إرسال إلى الضيف')}</div>
      <div className="grid gap-2">
        <div><label className="label">WhatsApp</label><input className="input" type="tel" inputMode="tel" dir="ltr" placeholder="05xxxxxxxx / +9665…" value={phone} onChange={(ev) => setPhone(ev.target.value)} /></div>
        <div><label className="label">{t('Email', 'البريد الإلكتروني')}</label><input className="input" type="email" dir="ltr" placeholder="guest@example.com" value={email} onChange={(ev) => setEmail(ev.target.value)} />
          {!emailEnabled && <p className="mt-1 text-xs text-warn">{t('Email sending is not set up yet (SMTP settings).', 'إرسال البريد غير مفعّل بعد (إعدادات SMTP).')}</p>}</div>
      </div>
      {changed && <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="h-4 w-4 accent-brand" checked={save} onChange={(ev) => setSave(ev.target.checked)} />{t('Save these as the guest’s contact', 'حفظها كبيانات تواصل للضيف')}</label>}
      <div className="flex flex-wrap gap-2">
        <BusyButton busy={busy} onClick={send}><Send size={16} />{t('Send', 'إرسال')}</BusyButton>
        {canShare && <button type="button" className="btn-ghost" onClick={share}><Share2 size={16} />{t('Share image', 'مشاركة الصورة')}</button>}
        <a className="btn-ghost" href={qrPath} download="meal-pass-qr.png"><Download size={16} />{t('QR image', 'صورة الرمز')}</a>
        <button type="button" className="btn-ghost" onClick={() => { navigator.clipboard.writeText(target.url); toast(t('Link copied', 'تم نسخ الرابط')); }}><Copy size={16} />{t('Link', 'الرابط')}</button>
      </div>
      <p className="text-xs text-ink/50">{t('WhatsApp opens with the message and link ready; the link shows the QR picture. Press send inside WhatsApp. Email is sent automatically with the QR attached.', 'يفتح واتساب والرسالة والرابط جاهزان، ويعرض الرابط صورة الرمز. اضغط إرسال داخل واتساب. يُرسل البريد تلقائياً مع صورة الرمز.')}</p>
    </div>
  );
}
