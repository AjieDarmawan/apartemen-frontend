import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { AuditPage } from '@/features/platform/AuditPage';

export default function Page() {
  return <SessionGate scope="PLATFORM" permissions={['platform.audit.view']}><Suspense><AuditPage /></Suspense></SessionGate>;
}
