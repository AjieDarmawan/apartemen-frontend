import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { MaintenancePage } from '@/features/maintenance/MaintenancePage';

const BASE = ['maintenance.create', 'maintenance.manage'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'maintenance' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['maintenance.create', 'maintenance.manage', 'report.operational']}><Suspense>
    <WithReport path="/maintenance" base={BASE} reports={REPORTS} inPage><MaintenancePage /></WithReport>
  </Suspense></SessionGate>;
}
