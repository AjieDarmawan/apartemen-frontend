import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { WithReport } from '@/components/WithReport';
import { BookingsPage } from '@/features/bookings/BookingsPage';

const BASE = ['booking.view'];
const REPORTS = { laporan: { permissions: ['report.operational', 'report.financial'], page: 'booking' } };

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['booking.view', 'report.financial', 'report.operational']}><Suspense>
    <WithReport path="/booking" base={BASE} reports={REPORTS}><BookingsPage /></WithReport>
  </Suspense></SessionGate>;
}
