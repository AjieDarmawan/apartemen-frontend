'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Empty, Loading, PageHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { DetailReports } from '@/features/reports/DetailReports';
import { REPORT_PAGES } from '@/features/reports/reportDefinitions';

/** /laporan lama: pendapatan sewa kini di Uang sewa (/pembayaran?tab=pendapatan); tanpa izin keuangan, ke laporan booking. */
export function ReportsPage() {
  const { can } = useAuth();
  const router = useRouter();
  const target = can('report.financial') ? '/pembayaran?tab=pendapatan' : '/booking?tab=laporan';
  useEffect(() => { router.replace(target); }, [router, target]);
  return <Loading label="Membuka laporan…" />;
}

/** Halaman submenu laporan (/laporan/<page>). */
export function ReportCategoryPage({ page }: { page: string }) {
  const definition = REPORT_PAGES[page];
  if (!definition) return <Card><Empty>Laporan tidak ditemukan.</Empty></Card>;
  return <><PageHeader title={definition.title} subtitle={definition.subtitle} /><Suspense><DetailReports key={page} keys={definition.keys} /></Suspense></>;
}
