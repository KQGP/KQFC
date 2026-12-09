'use client';
import Link from 'next/link';
import { useLang, LangToggle } from './Lang';

export default function Nav() {
  const { t } = useLang();
  const items: [string, string][] = [
    ['/hotel', t('Reception', 'الاستقبال')], ['/admin', t('Admin', 'الإدارة')],
    ['/erp/reports', t('Reports', 'التقارير')], ['/cashier', t('Cashier', 'الكاشير')]
  ];
  return (
    <nav className="no-print mb-4 flex flex-wrap items-center gap-1 border-b border-ink/10 pb-3">
      {items.map(([h, l]) => <Link key={h} href={h} className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-ink/5">{l}</Link>)}
      <span className="ms-auto flex items-center gap-2">
        <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}>{t('Sign out', 'خروج')}</button>
        <LangToggle />
      </span>
    </nav>
  );
}
