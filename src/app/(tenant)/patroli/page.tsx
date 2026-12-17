import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { PatrolPage } from '@/features/security/PatrolPage';

const BASE = ['security.patrol', 'security.manage'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'patroli' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['security.patrol', 'security.manage', 'report.operational']}><Suspense>
    <WithReport path="/patroli" base={BASE} reports={REPORTS} inPage><PatrolPage /></WithReport>
  </Suspense></SessionGate>;
}
