import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { ParkingPage } from '@/features/parking/ParkingPage';

const BASE = ['parking.operate', 'parking.member', 'parking.manage'];
const REPORTS = { laporan: { permissions: ['report.financial'], page: 'parkir' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['parking.operate', 'parking.member', 'parking.manage', 'report.financial']}><Suspense>
    <WithReport path="/parkir" base={BASE} reports={REPORTS}><ParkingPage /></WithReport>
  </Suspense></SessionGate>;
}
