import { notFound } from 'next/navigation';
import { SessionGate } from '@/components/SessionGate';
import { ReportCategoryPage } from '@/features/operations/ReportsPage';
import { REPORT_PAGES } from '@/features/reports/reportDefinitions';

export default async function Page({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!REPORT_PAGES[page]) notFound();
  return <SessionGate scope="TENANT" permissions={['report.financial', 'report.operational']}><ReportCategoryPage page={page} /></SessionGate>;
}
