'use client';

import { Suspense, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageHeader } from './ui';
import { useAuth } from '@/lib/auth';
import { pageTitle } from '@/features/guide/intros';
import { DetailReports } from '@/features/reports/DetailReports';
import { REPORT_PAGES } from '@/features/reports/reportDefinitions';

/** Satu laporan yang ditempel di halaman kerja: ?tab=<kunci>. `page` = REPORT_PAGES, atau `view` untuk laporan khusus. */
export type PageReport = { permissions: string[]; page?: string; view?: ReactNode };

/**
 * Laporan ikut di menu kerjanya (mis. laporan komplain di /komplain?tab=laporan), bukan di menu Laporan terpisah.
 * Yang punya akses halaman (`base`) melihat halaman biasa; ?tab=<laporan> membuka laporannya.
 * Yang hanya punya akses laporan (mis. Owner) langsung melihat laporannya.
 * `inPage` = halaman sudah punya tab laporannya sendiri; di sini hanya menangani yang tidak punya akses halaman.
 */
export function WithReport({ path, base, reports, inPage, children }: { path: string; base: string[]; reports: Record<string, PageReport>; inPage?: boolean; children: ReactNode }) {
  const { can } = useAuth();
  const tab = useSearchParams().get('tab') ?? '';
  const allowed = Object.keys(reports).filter((key) => reports[key]!.permissions.some((permission) => can(permission)));
  const working = base.some((permission) => can(permission));
  const shown = allowed.includes(tab) ? tab : working ? undefined : allowed[0];
  if (!shown || (working && inPage)) return <>{children}</>;
  const report = reports[shown]!;
  const page = report.page ? REPORT_PAGES[report.page] : undefined;
  return <>
    <PageHeader title={pageTitle(path, shown)} subtitle={page?.subtitle} />
    {report.view ?? (page && <Suspense><DetailReports key={shown} keys={page.keys} /></Suspense>)}
  </>;
}
