import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { FinancePage } from '@/features/finance/FinancePage';
import { SalesReport } from '@/features/reports/SalesReport';

const BASE = ['invoice.view'];
const REPORTS = { pendapatan: { permissions: ['report.financial'], view: <SalesReport /> }, sewa: { permissions: ['report.financial'], page: 'sewa' }, laporan: { permissions: ['report.financial'], page: 'keuangan' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['invoice.view', 'report.financial']}><Suspense>
    <WithReport path="/pembayaran" base={BASE} reports={REPORTS}><FinancePage /></WithReport>
  </Suspense></SessionGate>;
}
