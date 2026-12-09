'use client';
import Link from 'next/link';
import { useLang, LangToggle } from '@/components/Lang';

export default function Home() {
  const { t } = useLang();
  const items = [
    ['/hotel', t('Hotel reception', 'استقبال الفندق')],
    ['/admin', t('Admin: restaurants & companies', 'الإدارة: المطاعم والشركات')],
    ['/cashier', t('Restaurant cashier', 'كاشير المطعم')],
    ['/erp/reports', t('Accounting reports', 'التقارير المحاسبية')]
  ];
  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">{t('Hotel Meal Wallet', 'محفظة وجبات الفندق')}</h1><LangToggle /></div>
      {items.map(([href, label]) => <Link key={href} href={href} className="btn-ghost w-full">{label}</Link>)}
    </main>
  );
}
