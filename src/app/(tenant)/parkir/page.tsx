import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { ParkingPage } from '@/features/parking/ParkingPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['parking.operate', 'parking.manage']}><Suspense><ParkingPage /></Suspense></SessionGate>;
}
