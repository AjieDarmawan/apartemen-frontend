import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { IncidentsPage } from '@/features/security/IncidentsPage';

const BASE = ['incident.report'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'keamanan' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['incident.report', 'report.operational']}><Suspense>
    <WithReport path="/kejadian" base={BASE} reports={REPORTS} inPage><IncidentsPage /></WithReport>
  </Suspense></SessionGate>;
}
