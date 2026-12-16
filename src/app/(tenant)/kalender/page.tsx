import { SessionGate } from '@/components/SessionGate';
import { BookingsPage } from '@/features/bookings/BookingsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['booking.view']}><BookingsPage calendar /></SessionGate>;
}
