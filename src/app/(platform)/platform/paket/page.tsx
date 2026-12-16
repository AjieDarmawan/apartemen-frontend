import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { PlansPage } from '@/features/platform/PlansPage';

export default function Page() {
  return <SessionGate scope="PLATFORM" permissions={['platform.subscription.manage']}><Suspense><PlansPage /></Suspense></SessionGate>;
}
