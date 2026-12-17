import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { GuestsPage } from '@/features/operations/GuestsPage';

const BASE = ['guest.view'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'penyewa' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['guest.view', 'report.operational']}><Suspense>
    <WithReport path="/penyewa" base={BASE} reports={REPORTS}><GuestsPage /></WithReport>
  </Suspense></SessionGate>;
}
