import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Modal } from '@/components/ui';
import { fd } from '@/lib/format';
import type { Period } from '@/lib/period';
import { DetailReports } from '@/features/reports/DetailReports';
import { REPORT_PAGES } from '@/features/reports/reportDefinitions';
import type { ReportCard } from './analytics';

const SALES = { title: 'Pendapatan sewa', subtitle: 'Uang sewa yang diterima, booking baru, dan pendapatan per unit.', keys: ['transactions', 'sold', 'units'] };

/** Rincian satu laporan tanpa meninggalkan dashboard: angka penting, grafik, tabel, dan unduhan. `href` = alamat laporan. */
export function ReportPopup({ href, card, range, propertyId, onClose }: { href: string | null; card?: ReportCard; range: Period; propertyId: string; onClose: () => void }) {
  const [path = '', search] = (href ?? '').split('?');
  const page = path === '/laporan' ? SALES : REPORT_PAGES[path.replace('/laporan/', '')];
  const start = new URLSearchParams(search).get('laporan') ?? undefined;
  return <Modal open={!!href} wide onClose={onClose} title={page?.title} description={page?.subtitle}
    footer={<><button type="button" className="btn" onClick={onClose}>Tutup</button><Link className="btn p" href={href ?? '/laporan'}>Buka halaman laporan <ArrowUpRight size={15} aria-hidden /></Link></>}>
    {card && <section className="popup-facts"><p>Ringkasan {fd(range.from, true)} – {fd(range.to, true)}, sesuai tanggal di dashboard</p><dl className="report-totals"><div><dt>{card.label}</dt><dd>{card.value}</dd></div>{card.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
    {page && <div><DetailReports key={href} keys={page.keys} start={start} initialRange={range} initialProperty={propertyId} /></div>}
  </Modal>;
}
