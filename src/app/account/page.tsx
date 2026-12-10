'use client';
import { useEffect, useState } from 'react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge, Field, useUI } from '@/components/ui';
import { api } from '@/lib/client';

export default function Account() {
  const { t } = useLang();
  const { toast } = useUI();
  const [me, setMe] = useState<{ name: string; role: string; owner: boolean } | null>(null);
  const [f, setF] = useState({ current: '', next: '' });
  useEffect(() => { api('/api/auth/me').then((r) => r.ok && setMe(r.data)); }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await api('/api/auth/password', { body: f });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(t('Password changed', 'تم تغيير كلمة المرور')); setF({ current: '', next: '' });
  }
  return (
    <AppShell title={t('My account', 'حسابي')}>
      <div className="card max-w-md space-y-4">
        <div className="flex items-center justify-between"><div className="text-lg font-bold">{me?.name}</div>{me && <Badge tone="brand">{me.role}</Badge>}</div>
        {me?.owner ? <p className="text-sm text-ink/70">{t('The owner password is set in Vercel (HOTEL_ADMIN_PASSWORD). Create named accounts under Staff accounts.', 'كلمة مرور المالك تُضبط في Vercel (HOTEL_ADMIN_PASSWORD). أنشئ حسابات بأسماء من صفحة حسابات الموظفين.')}</p> : (
          <form onSubmit={save} className="space-y-3">
            <Field label={t('Current password', 'كلمة المرور الحالية')}><input className="input" type="password" required autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
            <Field label={t('New password (8+ characters)', 'كلمة مرور جديدة (8 أحرف فأكثر)')}><input className="input" type="password" required minLength={8} autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
            <button className="btn">{t('Change password', 'تغيير كلمة المرور')}</button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
