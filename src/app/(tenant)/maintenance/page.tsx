import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { MaintenancePage } from '@/features/maintenance/MaintenancePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['maintenance.create', 'maintenance.manage']}><Suspense><MaintenancePage /></Suspense></SessionGate>;
}
