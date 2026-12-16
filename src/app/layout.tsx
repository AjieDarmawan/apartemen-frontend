import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'PropertyOS',
  description: 'Operasional apartemen dan pengelolaan tenant.',
  icons: '/favicon.svg',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body><Providers>{children}</Providers></body></html>;
}
