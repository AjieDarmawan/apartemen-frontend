import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { OwnersPage } from '@/features/building/OwnersPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['owner.manage', 'building.billing', 'meter.record']}><Suspense><OwnersPage /></Suspense></SessionGate>;
}
