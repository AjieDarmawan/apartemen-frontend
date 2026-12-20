'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type Paper = 'A4' | 'A4_WIDE' | 'A5' | 'THERMAL';

const PAGE_RULE: Record<Paper, string> = {
  A4: 'size: A4 portrait; margin: 14mm',
  A4_WIDE: 'size: A4 landscape; margin: 11mm',
  A5: 'size: A5 landscape; margin: 9mm',
  // Tinggi 297mm cukup untuk struk; driver printer thermal memotong sesuai panjang isi.
  THERMAL: 'size: 80mm 297mm; margin: 3mm 4mm',
};

/**
 * Cetak dokumen lewat dialog print browser tanpa membuka halaman baru:
 * dokumen dirender ke portal `.print-root`, `body.printing` menyembunyikan sisa aplikasi (lihat globals.css),
 * lalu `window.print()` dipanggil. Pilihan "Simpan sebagai PDF" di dialog print menghasilkan file PDF.
 */
export function usePrint() {
  const [job, setJob] = useState<{ paper: Paper; content: ReactNode; title: string }>();

  useEffect(() => {
    if (!job) return;
    const previousTitle = document.title;
    document.title = job.title; // nama file default saat "Simpan sebagai PDF"
    document.body.classList.add('printing');
    const finish = () => setJob(undefined);
    window.addEventListener('afterprint', finish);
    let cancelled = false;
    // Tunggu gambar (logo) termuat agar tidak hilang dari hasil cetak; maksimal 3 detik.
    const frame = requestAnimationFrame(() => {
      const images = [...document.querySelectorAll<HTMLImageElement>('.print-root img')];
      const loaded = Promise.all(images.map((img) => img.decode().catch(() => undefined)));
      void Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, 3000))]).then(() => { if (!cancelled) window.print(); });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', finish);
      document.body.classList.remove('printing');
      document.title = previousTitle;
    };
  }, [job]);

  const portal = job ? createPortal(
    <div className="print-root"><style>{`@page { ${PAGE_RULE[job.paper]} }`}</style>{job.content}</div>,
    document.body,
  ) : null;

  return { print: (content: ReactNode, paper: Paper, title: string) => setJob({ content, paper, title }), printing: !!job, portal };
}
