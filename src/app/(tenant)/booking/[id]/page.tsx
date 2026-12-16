import { SessionGate } from '@/components/SessionGate';
import { BookingDetailPage } from '@/features/bookings/BookingDetailPage';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SessionGate scope="TENANT" permissions={['booking.view']}><BookingDetailPage id={id} /></SessionGate>;
}
