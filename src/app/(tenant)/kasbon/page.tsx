import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { AdvancesPage } from '@/features/advances/AdvancesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['advance.request', 'advance.approve', 'advance.disburse', 'accounting.view']}><Suspense><AdvancesPage /></Suspense></SessionGate>;
}
