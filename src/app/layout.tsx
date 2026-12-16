import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Poppins } from 'next/font/google';
import { Providers } from './providers';
import './globals.css';

// Font wordmark MKASIR (sama dengan aplikasi mobile). Dipakai lewat var(--font-brand).
const brandFont = Poppins({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-brand', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'MKASIR Rent', template: '%s · MKASIR Rent' },
  description: 'MKASIR Rent — manajemen sewa apartemen: booking, check-in, pembayaran, dan deposit.',
  applicationName: 'MKASIR Rent',
  icons: { icon: '/brand/logo_mark.png', apple: '/brand/logo_mark.png' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id" className={brandFont.variable}><body><Providers>{children}</Providers></body></html>;
}
