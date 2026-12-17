import { notFound, redirect } from 'next/navigation';
import { SessionGate } from '@/components/SessionGate';
import { ReportCategoryPage } from '@/features/operations/ReportsPage';
import { REPORT_PAGES } from '@/features/reports/reportDefinitions';

/** Laporan yang sudah pindah ke tab di halaman kerjanya; alamat lama tetap diarahkan ke sana. */
const MOVED: Record<string, string> = {
  keuangan: '/pembayaran?tab=laporan', 'keuangan-gedung': '/iuran?tab=laporan', booking: '/booking?tab=laporan', unit: '/unit?tab=laporan',
  penyewa: '/penyewa?tab=laporan', tamu: '/tamu?tab=laporan', komplain: '/komplain?tab=laporan', fasilitas: '/fasilitas?tab=laporan', parkir: '/parkir?tab=laporan',
  keamanan: '/kejadian?tab=laporan', patroli: '/patroli?tab=laporan', maintenance: '/maintenance?tab=laporan', aset: '/aset?tab=laporan',
};

export default async function Page({ params, searchParams }: { params: Promise<{ page: string }>; searchParams: Promise<{ laporan?: string }> }) {
  const { page } = await params;
  if (MOVED[page]) {
    const { laporan } = await searchParams;
    const target = page === 'penyewa' && laporan === 'visitors' ? MOVED.tamu! : MOVED[page]; // dulu satu halaman "Penyewa & tamu"
    redirect(laporan ? `${target}&laporan=${encodeURIComponent(laporan)}` : target);
  }
  if (!REPORT_PAGES[page]) notFound();
  return <SessionGate scope="TENANT" permissions={['report.financial', 'report.operational']}><ReportCategoryPage page={page} /></SessionGate>;
}
