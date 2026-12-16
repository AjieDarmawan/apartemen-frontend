import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { UnitsPage } from '@/features/units/UnitsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['unit.view']}><Suspense><UnitsPage /></Suspense></SessionGate>;
}
