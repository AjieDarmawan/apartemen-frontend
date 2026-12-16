import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { StayPage } from '@/features/bookings/StayPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['checkin.process']}><Suspense><StayPage direction="in" /></Suspense></SessionGate>;
}
