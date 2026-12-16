import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { ResidentsPage } from '@/features/residents/ResidentsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['guest.view', 'resident.manage', 'access.card.manage']}><Suspense><ResidentsPage /></Suspense></SessionGate>;
}
