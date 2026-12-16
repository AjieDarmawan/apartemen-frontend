import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { FacilitiesPage } from '@/features/facilities/FacilitiesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['facility.book', 'facility.manage', 'facility.approve']}><Suspense><FacilitiesPage /></Suspense></SessionGate>;
}
