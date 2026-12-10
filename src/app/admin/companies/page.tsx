'use client';
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useLang } from '@/components/Lang';
import AppShell from '@/components/AppShell';
import { Badge, Field, Modal, useUI } from '@/components/ui';
import { api } from '@/lib/client';

type C = { id: string; name: string; contactEmail: string; creditLimit: string; outstanding: string; active: boolean; passes: number };

export default function Companies() {
  const { t } = useLang();
  const { confirm, toast } = useUI();
  const [cs, setCs] = useState<C[]>([]);
  const [form, setForm] = useState<{ id?: string; name: string; contactEmail: string; creditLimit: string } | null>(null);
  const load = useCallback(async () => { const r = await api('/api/companies'); if (r.ok) setCs(r.data); }, []);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!form) return;
    const body = { name: form.name, contactEmail: form.contactEmail, creditLimit: form.creditLimit || '0' };
    const r = form.id ? await api('/api/companies', { method: 'PATCH', body: { id: form.id, ...body } }) : await api('/api/companies', { body });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(t('Saved', 'تم الحفظ')); setForm(null); load();
  }
  async function toggle(c: C) {
    if (c.active && !(await confirm({ title: t('Disable this company?', 'تعطيل هذه الشركة؟'), message: t('No new passes can be issued for it. Existing passes keep working.', 'لا يمكن إصدار بطاقات جديدة لها. البطاقات الحالية تبقى فعالة.'), confirmText: t('Disable', 'تعطيل'), danger: true }))) return;
    const r = await api('/api/companies', { method: 'PATCH', body: { id: c.id, active: !c.active } });
    if (!r.ok) return toast(r.data.error, 'bad'); load();
  }
  async function remove(c: C) {
    if (!(await confirm({ title: t('Delete company?', 'حذف الشركة؟'), message: c.name, confirmText: t('Delete', 'حذف'), danger: true }))) return;
    const r = await api('/api/companies', { method: 'DELETE', body: { id: c.id } });
    if (!r.ok) return toast(r.data.error, 'bad');
    toast(t('Deleted', 'تم الحذف')); load();
  }

  return (
    <AppShell title={t('Companies', 'الشركات')} subtitle={t('Client companies that guests are issued credit under. Reception picks from this list.', 'الشركات العميلة التي تُصدر البطاقات باسمها. يختار الاستقبال من هذه القائمة.')} actions={<button className="btn" onClick={() => setForm({ name: '', contactEmail: '', creditLimit: '' })}><Plus size={16} />{t('Add company', 'إضافة شركة')}</button>}>
      <div className="card !p-0 overflow-x-auto">
        <table className="tbl">
          <thead><tr>{[t('Company', 'الشركة'), t('Email', 'البريد'), t('Credit limit', 'حد الائتمان'), t('Unspent credit', 'رصيد غير مستخدم'), t('Passes', 'البطاقات'), t('Status', 'الحالة'), ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>
            {cs.map((c) => (
              <tr key={c.id} className={c.active ? '' : 'opacity-60'}>
                <td className="font-semibold">{c.name}</td><td className="text-ink/70">{c.contactEmail || '—'}</td>
                <td className="tabular-nums">{Number(c.creditLimit) > 0 ? c.creditLimit : t('No limit', 'بدون حد')}</td>
                <td className="font-bold tabular-nums">{c.outstanding}</td><td className="tabular-nums">{c.passes}</td>
                <td><Badge tone={c.active ? 'ok' : 'bad'}>{c.active ? t('Active', 'نشطة') : t('Disabled', 'معطلة')}</Badge></td>
                <td><div className="flex flex-wrap justify-end gap-1.5">
                  <button className="btn-ghost btn-sm" onClick={() => setForm({ id: c.id, name: c.name, contactEmail: c.contactEmail, creditLimit: Number(c.creditLimit) > 0 ? c.creditLimit : '' })}><Pencil size={13} />{t('Edit', 'تعديل')}</button>
                  <button className="btn-ghost btn-sm" onClick={() => toggle(c)}><Power size={13} />{c.active ? t('Disable', 'تعطيل') : t('Enable', 'تفعيل')}</button>
                  {c.passes === 0 && <button className="btn-danger btn-sm" onClick={() => remove(c)}><Trash2 size={13} /></button>}
                </div></td>
              </tr>
            ))}
            {!cs.length && <tr><td colSpan={7} className="py-10 text-center text-ink/50">{t('No companies yet. Add one so reception can issue passes.', 'لا توجد شركات. أضف شركة ليتمكن الاستقبال من الإصدار.')}</td></tr>}
          </tbody>
        </table>
      </div>
      {form && (
        <Modal title={form.id ? t('Edit company', 'تعديل الشركة') : t('Add company', 'إضافة شركة')} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <Field label={t('Company name', 'اسم الشركة')}><input className="input" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label={t('Contact email', 'البريد الإلكتروني')}><input className="input" type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} /></Field>
            <Field label={t('Credit limit in SAR (empty = no limit)', 'حد الائتمان بالريال (فارغ = بدون حد)')}><input className="input" inputMode="decimal" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} /></Field>
            <p className="text-xs text-ink/50">{t('The limit caps the total unspent credit the company can hold at one time.', 'الحد يحدد إجمالي الرصيد غير المستخدم الذي يمكن أن تملكه الشركة في وقت واحد.')}</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>{t('Cancel', 'إلغاء')}</button><button className="btn">{t('Save', 'حفظ')}</button></div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
