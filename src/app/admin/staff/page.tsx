'use client';
import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, Power } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge, Field, Modal, useUI } from '@/components/ui';
import { api } from '@/lib/client';

type U = { id: string; username: string; name: string; role: 'ADMIN' | 'ACCOUNTANT' | 'STAFF'; active: boolean };

export default function Staff() {
  const { t } = useLang();
  const { confirm, prompt, toast } = useUI();
  const [us, setUs] = useState<U[]>([]);
  const [form, setForm] = useState<{ id?: string; name: string; username: string; password: string; role: U['role'] } | null>(null);
  const load = useCallback(async () => { const r = await api('/api/admin/staff'); if (r.ok) setUs(r.data); }, []);
  useEffect(() => { load(); }, [load]);
  const roleLabel = { ADMIN: t('Administrator', 'مدير'), ACCOUNTANT: t('Accountant', 'محاسب'), STAFF: t('Reception', 'استقبال') };

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!form) return;
    const r = form.id ? await api('/api/admin/staff', { method: 'PATCH', body: { id: form.id, name: form.name, role: form.role } }) : await api('/api/admin/staff', { body: form });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(t('Saved', 'تم الحفظ')); setForm(null); load();
  }
  async function resetPw(u: U) {
    const password = await prompt({ title: t('Reset password', 'إعادة تعيين كلمة المرور'), label: `${u.name} · ${t('new password (8+ characters)', 'كلمة مرور جديدة (8 أحرف فأكثر)')}`, minLength: 8 });
    if (!password) return;
    const r = await api('/api/admin/staff', { method: 'PATCH', body: { id: u.id, password } });
    r.ok ? toast(t('Password changed', 'تم تغيير كلمة المرور')) : toast(r.data.error, 'bad');
  }
  async function toggle(u: U) {
    if (u.active && !(await confirm({ title: t('Disable this account?', 'تعطيل هذا الحساب؟'), message: `${u.name} (${u.username})`, confirmText: t('Disable', 'تعطيل'), danger: true }))) return;
    const r = await api('/api/admin/staff', { method: 'PATCH', body: { id: u.id, active: !u.active } });
    r.ok ? load() : toast(r.data.error, 'bad');
  }

  return (
    <AppShell title={t('Staff accounts', 'حسابات الموظفين')} subtitle={t('Everyone signs in with their own account, and every action is logged under their name.', 'يدخل كل موظف بحسابه الخاص وتُسجل كل عملية باسمه.')} actions={<button className="btn" onClick={() => setForm({ name: '', username: '', password: '', role: 'STAFF' })}><Plus size={16} />{t('Add staff', 'إضافة موظف')}</button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        {([['ADMIN', t('Everything: reception, accounting, restaurants, companies, staff and the audit log.', 'كل شيء: الاستقبال والمحاسبة والمطاعم والشركات والموظفون وسجل العمليات.')], ['ACCOUNTANT', t('Reports and restaurant payouts only.', 'التقارير ومستحقات المطاعم فقط.')], ['STAFF', t('Reception only: issue passes, top up, replace QR, void charges.', 'الاستقبال فقط: إصدار البطاقات والشحن واستبدال الرمز وإلغاء العمليات.')]] as const).map(([r, d]) => (
          <div key={r} className="card !p-4"><Badge tone="brand">{roleLabel[r]}</Badge><p className="mt-2 text-sm text-ink/70">{d}</p></div>
        ))}
      </div>
      <div className="card !p-0 overflow-x-auto">
        <table className="tbl">
          <thead><tr>{[t('Name', 'الاسم'), t('Username', 'اسم المستخدم'), t('Role', 'الصلاحية'), t('Status', 'الحالة'), ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>
            {us.map((u) => (
              <tr key={u.id} className={u.active ? '' : 'opacity-60'}>
                <td className="font-semibold">{u.name}</td><td className="font-mono" dir="ltr">{u.username}</td>
                <td><Badge tone="brand">{roleLabel[u.role]}</Badge></td>
                <td><Badge tone={u.active ? 'ok' : 'bad'}>{u.active ? t('Active', 'نشط') : t('Disabled', 'معطل')}</Badge></td>
                <td><div className="flex flex-wrap justify-end gap-1.5">
                  <button className="btn-ghost btn-sm" onClick={() => setForm({ id: u.id, name: u.name, username: u.username, password: '', role: u.role })}><Pencil size={13} />{t('Edit', 'تعديل')}</button>
                  <button className="btn-ghost btn-sm" onClick={() => resetPw(u)}><KeyRound size={13} />{t('Password', 'كلمة المرور')}</button>
                  <button className="btn-ghost btn-sm" onClick={() => toggle(u)}><Power size={13} />{u.active ? t('Disable', 'تعطيل') : t('Enable', 'تفعيل')}</button>
                </div></td>
              </tr>
            ))}
            {!us.length && <tr><td colSpan={5} className="py-10 text-center text-ink/50">{t('No staff accounts yet. You are signed in as the built-in owner account.', 'لا توجد حسابات بعد. أنت مسجل بحساب المالك المدمج.')}</td></tr>}
          </tbody>
        </table>
      </div>
      {form && (
        <Modal title={form.id ? t('Edit staff', 'تعديل موظف') : t('Add staff', 'إضافة موظف')} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <Field label={t('Full name', 'الاسم الكامل')}><input className="input" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            {!form.id && <Field label={t('Username (letters, numbers, . _ -)', 'اسم المستخدم (حروف وأرقام . _ -)')}><input className="input" dir="ltr" required autoCapitalize="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>}
            {!form.id && <Field label={t('Password (8+ characters)', 'كلمة المرور (8 أحرف فأكثر)')}><input className="input" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>}
            <Field label={t('Role', 'الصلاحية')}>
              <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as U['role'] })}>{(['STAFF', 'ACCOUNTANT', 'ADMIN'] as const).map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}</select>
            </Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>{t('Cancel', 'إلغاء')}</button><button className="btn">{t('Save', 'حفظ')}</button></div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
