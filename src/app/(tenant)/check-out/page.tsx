import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { StayPage } from '@/features/bookings/StayPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['checkout.process']}><Suspense><StayPage direction="out" /></Suspense></SessionGate>;
}
