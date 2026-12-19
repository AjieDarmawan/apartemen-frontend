import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { ComplaintsPage } from '@/features/frontoffice/ComplaintsPage';

const BASE = ['complaint.manage', 'complaint.department'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'komplain' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['complaint.manage', 'complaint.department', 'report.operational']}><Suspense>
    <WithReport path="/komplain" base={BASE} reports={REPORTS}><ComplaintsPage /></WithReport>
  </Suspense></SessionGate>;
}
