import { SessionGate } from '@/components/SessionGate';
import { StayPage } from '@/features/bookings/StayPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['checkout.process']}><StayPage direction="out" /></SessionGate>;
}
