import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { UnitsPage } from '@/features/units/UnitsPage';

const BASE = ['unit.view'];
const REPORTS = { laporan: { permissions: ['report.operational', 'report.financial'], page: 'unit' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['unit.view', 'report.financial', 'report.operational']}><Suspense>
    <WithReport path="/unit" base={BASE} reports={REPORTS}><UnitsPage /></WithReport>
  </Suspense></SessionGate>;
}
