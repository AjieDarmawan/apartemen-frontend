import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { VisitorsPage } from '@/features/operations/OperationsPage';

const BASE = ['visitor.manage'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'tamu' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['visitor.manage', 'report.operational']}><Suspense>
    <WithReport path="/tamu" base={BASE} reports={REPORTS}><VisitorsPage /></WithReport>
  </Suspense></SessionGate>;
}
