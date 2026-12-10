'use client';
import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge, Field, Modal, useUI } from '@/components/ui';
import { api } from '@/lib/client';

type R = { id: string; code: string | null; name: string; active: boolean; payable: string; used: boolean };

export default function Restaurants() {
  const { t } = useLang();
  const { confirm, prompt, toast } = useUI();
  const [rs, setRs] = useState<R[]>([]);
  const [form, setForm] = useState<{ id?: string; name: string; code: string; pin: string } | null>(null);
  const [created, setCreated] = useState<{ name: string; code: string; pin: string } | null>(null);
  const load = useCallback(async () => { const r = await api('/api/admin/restaurants'); if (r.ok) setRs(r.data); }, []);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!form) return;
    const r = form.id ? await api('/api/admin/restaurants', { method: 'PATCH', body: { id: form.id, name: form.name, code: form.code } }) : await api('/api/admin/restaurants', { body: { name: form.name, code: form.code, pin: form.pin } });
    if (!r.ok) return toast(r.data.error, 'bad');
    if (!form.id) setCreated({ name: r.data.name, code: r.data.code, pin: form.pin });
    toast(t('Saved', 'تم الحفظ')); setForm(null); load();
  }
  async function resetPin(r: R) {
    const pin = await prompt({ title: t('Reset password', 'إعادة تعيين كلمة المرور'), label: `${r.name} · ${t('new password (4-20 characters)', 'كلمة مرور جديدة (4-20 حرفاً)')}`, minLength: 4, note: t('Every device signed in to this restaurant is signed out.', 'سيتم تسجيل خروج كل الأجهزة المسجلة لهذا المطعم.') });
    if (!pin) return;
    const res = await api('/api/admin/restaurants', { method: 'PATCH', body: { id: r.id, pin } });
    if (!res.ok) return toast(res.data.error, 'bad');
    setCreated({ name: r.name, code: r.code ?? r.id, pin }); load();
  }
  async function toggle(r: R) {
    if (r.active && !(await confirm({ title: t('Disable this restaurant?', 'تعطيل هذا المطعم؟'), message: t(`${r.name} is signed out on every device and cannot take payments until you enable it again.`, `سيتم تسجيل خروج ${r.name} من كل الأجهزة ولن يستطيع استقبال المدفوعات حتى تعيد تفعيله.`), confirmText: t('Disable', 'تعطيل'), danger: true }))) return;
    const res = await api('/api/admin/restaurants', { method: 'PATCH', body: { id: r.id, active: !r.active } });
    if (!res.ok) return toast(res.data.error, 'bad');
    toast(r.active ? t('Disabled', 'تم التعطيل') : t('Enabled', 'تم التفعيل')); load();
  }
  async function remove(r: R) {
    if (!(await confirm({ title: t('Delete restaurant?', 'حذف المطعم؟'), message: r.name, confirmText: t('Delete', 'حذف'), danger: true }))) return;
    const res = await api('/api/admin/restaurants', { method: 'DELETE', body: { id: r.id } });
    if (!res.ok) return toast(res.data.error, 'bad');
    toast(t('Deleted', 'تم الحذف')); load();
  }

  return (
    <AppShell title={t('Restaurants', 'المطاعم')} subtitle={t('Partner restaurants and their cashier sign-ins.', 'المطاعم الشريكة وحسابات الكاشير.')} actions={<button className="btn" onClick={() => setForm({ name: '', code: '', pin: '' })}><Plus size={16} />{t('Add restaurant', 'إضافة مطعم')}</button>}>
      <div className="card !p-0 overflow-x-auto">
        <table className="tbl">
          <thead><tr>{[t('Restaurant', 'المطعم'), t('Sign-in ID', 'رقم الدخول'), t('Status', 'الحالة'), t('Hotel owes', 'المستحق عليه'), ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>
            {rs.map((r) => (
              <tr key={r.id} className={r.active ? '' : 'opacity-60'}>
                <td className="font-semibold">{r.name}</td>
                <td className="font-mono" dir="ltr">{r.code ?? '—'}</td>
                <td><Badge tone={r.active ? 'ok' : 'bad'}>{r.active ? t('Active', 'نشط') : t('Disabled', 'معطل')}</Badge></td>
                <td className="font-bold tabular-nums">{r.payable} SAR</td>
                <td><div className="flex flex-wrap justify-end gap-1.5">
                  <button className="btn-ghost btn-sm" onClick={() => setForm({ id: r.id, name: r.name, code: r.code ?? '', pin: '' })}><Pencil size={13} />{t('Edit', 'تعديل')}</button>
                  <button className="btn-ghost btn-sm" onClick={() => resetPin(r)}><KeyRound size={13} />{t('Password', 'كلمة المرور')}</button>
                  <button className="btn-ghost btn-sm" onClick={() => toggle(r)}><Power size={13} />{r.active ? t('Disable', 'تعطيل') : t('Enable', 'تفعيل')}</button>
                  {!r.used && <button className="btn-danger btn-sm" onClick={() => remove(r)}><Trash2 size={13} /></button>}
                </div></td>
              </tr>
            ))}
            {!rs.length && <tr><td colSpan={5} className="py-10 text-center text-ink/50">{t('No restaurants yet.', 'لا توجد مطاعم بعد.')}</td></tr>}
          </tbody>
        </table>
      </div>

      {form && (
        <Modal title={form.id ? t('Edit restaurant', 'تعديل المطعم') : t('Add restaurant', 'إضافة مطعم')} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <Field label={t('Restaurant name', 'اسم المطعم')}><input className="input" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label={t('Sign-in ID', 'رقم الدخول')}><input className="input" dir="ltr" placeholder={form.id ? '' : t('leave empty for the next number (1, 2, 3…)', 'اتركه فارغاً للرقم التالي (1، 2، 3…)')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
            {!form.id && <Field label={t('Password (4-20 characters)', 'كلمة المرور (4-20 حرفاً)')}><input className="input" required minLength={4} maxLength={20} value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} /></Field>}
            <div className="flex justify-end gap-2 pt-1"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>{t('Cancel', 'إلغاء')}</button><button className="btn">{t('Save', 'حفظ')}</button></div>
          </form>
        </Modal>
      )}
      {created && (
        <Modal title={t('Cashier sign-in details', 'بيانات دخول الكاشير')} onClose={() => setCreated(null)}>
          <div className="space-y-3">
            <p className="text-sm text-ink/70">{t('Give this to the cashier at', 'أعطِ هذا للكاشير في')} <b>{created.name}</b>. {t('The password is not shown again.', 'لن تظهر كلمة المرور مرة أخرى.')}</p>
            <dl className="space-y-1 rounded-xl bg-ink/5 p-4 text-sm" dir="ltr">
              <div><dt className="inline text-ink/60">Page: </dt><dd className="inline font-semibold">{typeof window !== 'undefined' ? window.location.origin : ''}/cashier</dd></div>
              <div><dt className="inline text-ink/60">ID: </dt><dd className="inline font-mono font-semibold">{created.code}</dd></div>
              <div><dt className="inline text-ink/60">Password: </dt><dd className="inline font-mono font-semibold">{created.pin}</dd></div>
            </dl>
            <button className="btn w-full" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/cashier\nID: ${created.code}\nPassword: ${created.pin}`); toast(t('Copied', 'تم النسخ')); }}><Copy size={16} />{t('Copy details', 'نسخ البيانات')}</button>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
