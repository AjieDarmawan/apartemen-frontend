import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { PatrolPage } from '@/features/security/PatrolPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['security.patrol', 'security.manage']}><Suspense><PatrolPage /></Suspense></SessionGate>;
}
