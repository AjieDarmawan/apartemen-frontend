import type { ReactNode } from 'react';
import Link from 'next/link';

/** Berlaku sejak; ubah tanggal ini setiap kali isi halaman hukum diubah. */
export const LEGAL_UPDATED = '17 Desember 2026';

/** Alamat kontak untuk privasi dan penghapusan data; bawaannya email manajemen MKASIR. */
export const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'manajemen.kasirr@gmail.com';

export function Contact() {
  return supportEmail
    ? <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
    : <>pengelola tempat Anda menyewa, atau tim MKASIR Living lewat menu bantuan di aplikasi</>;
}

/** Halaman publik (tanpa login) untuk App Store, Play Store, dan pengguna. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className="legal">
    <nav><Link href="/privasi">Kebijakan privasi</Link> · <Link href="/syarat">Syarat penggunaan</Link> · <Link href="/hapus-akun">Hapus akun</Link></nav>
    <h1>{title}</h1>
    <p className="muted">MKASIR Living · berlaku sejak {LEGAL_UPDATED}</p>
    {children}
  </main>;
}
