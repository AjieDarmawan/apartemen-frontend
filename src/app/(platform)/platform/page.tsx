import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { PlatformDashboard } from '@/features/platform/PlatformDashboard';

export default function Page() {
  return <SessionGate scope="PLATFORM" permissions={['platform.usage.view']}><Suspense><PlatformDashboard /></Suspense></SessionGate>;
}
