import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Providers } from '@/components/Lang';

export const metadata: Metadata = { title: 'Hotel Meal Wallet', manifest: '/manifest.json' };
export const viewport: Viewport = { themeColor: '#0b6e6e', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body><Providers>{children}</Providers></body></html>);
}
