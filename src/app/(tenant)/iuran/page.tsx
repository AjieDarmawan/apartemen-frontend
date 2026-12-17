import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { BillingPage } from '@/features/building/BillingPage';

const BASE = ['building.billing', 'meter.record'];
const REPORTS = { laporan: { permissions: ['report.financial'], page: 'keuangan-gedung' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['building.billing', 'meter.record', 'report.financial']}><Suspense>
    <WithReport path="/iuran" base={BASE} reports={REPORTS}><BillingPage /></WithReport>
  </Suspense></SessionGate>;
}
