import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { PatrolScanPage } from '@/features/security/PatrolScanPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['security.patrol']}><Suspense><PatrolScanPage /></Suspense></SessionGate>;
}
