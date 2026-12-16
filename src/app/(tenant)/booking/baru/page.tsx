import { SessionGate } from '@/components/SessionGate';
import { BookingCreatePage } from '@/features/bookings/BookingsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['booking.create']}><BookingCreatePage /></SessionGate>;
}
