'use client';

import { Card, Empty, PageHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { DetailReports } from '@/features/reports/DetailReports';
import { REPORT_PAGES } from '@/features/reports/reportDefinitions';
import { SalesReport } from '@/features/reports/SalesReport';

/** /laporan: ringkasan penjualan & pendapatan. Tanpa izin keuangan, tampilkan laporan booking. */
export function ReportsPage() {
  const { can } = useAuth();
  if (!can('report.financial')) return <ReportCategoryPage page="booking" />;
  return <><PageHeader title="Penjualan & pendapatan" subtitle="Pendapatan, booking terjual, okupansi, dan unit terlaris pada periode." /><SalesReport /></>;
}

/** Halaman submenu laporan (/laporan/<page>). */
export function ReportCategoryPage({ page }: { page: string }) {
  const definition = REPORT_PAGES[page];
  if (!definition) return <Card><Empty>Laporan tidak ditemukan.</Empty></Card>;
  return <><PageHeader title={definition.title} subtitle={definition.subtitle} /><DetailReports key={page} keys={definition.keys} /></>;
}
