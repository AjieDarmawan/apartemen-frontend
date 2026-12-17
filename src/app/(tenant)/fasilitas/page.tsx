import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { FacilitiesPage } from '@/features/facilities/FacilitiesPage';

const BASE = ['facility.book', 'facility.manage', 'facility.approve'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'fasilitas' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['facility.book', 'facility.manage', 'facility.approve', 'report.operational']}><Suspense>
    <WithReport path="/fasilitas" base={BASE} reports={REPORTS}><FacilitiesPage /></WithReport>
  </Suspense></SessionGate>;
}
