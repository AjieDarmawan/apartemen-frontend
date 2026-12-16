import { Hammer } from 'lucide-react';

import { Card, PageHeader } from '../../components/ui';

const WHAT: Record<string, string> = {
  M1: 'Master data & konfigurasi (properti, tower, lantai, tipe unit, harga, pengaturan, billing subscription).',
  M2: 'Operasional receptionist (booking wizard, kalender, penyewa, check-in, check-out, visitor).',
  M3: 'Keuangan (invoice, pembayaran manual + verifikasi Finance, deposit, denda, refund).',
  M4: 'Otomasi & laporan (reminder in-app + email, maintenance, laporan & ekspor).',
};

export function ComingSoon({ title, milestone }: { title: string; milestone: string }) {
  return (
    <>
      <PageHeader title={title} subtitle={`Dibangun di milestone ${milestone}`} />
      <Card>
        <div className="empty">
          <Hammer size={32} className="ic" />
          <p style={{ maxWidth: 520, margin: '8px auto' }}>{WHAT[milestone]}</p>
          <p className="note">Tampilan & alurnya sudah ada di prototype: <code>apartemen/prototype/index.html</code></p>
        </div>
      </Card>
    </>
  );
}
