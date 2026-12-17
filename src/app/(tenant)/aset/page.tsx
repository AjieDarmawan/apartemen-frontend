import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { AssetsPage } from '@/features/assets/AssetsPage';

const BASE = ['asset.view'];
const REPORTS = { laporan: { permissions: ['report.operational'], page: 'aset' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['asset.view', 'report.operational']}><Suspense>
    <WithReport path="/aset" base={BASE} reports={REPORTS} inPage><AssetsPage /></WithReport>
  </Suspense></SessionGate>;
}
