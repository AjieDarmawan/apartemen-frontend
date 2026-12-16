import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { DashboardPage } from '@/features/dashboard/DashboardPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['dashboard.view']}><Suspense><DashboardPage /></Suspense></SessionGate>;
}
