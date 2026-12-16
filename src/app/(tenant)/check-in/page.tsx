import { SessionGate } from '@/components/SessionGate';
import { StayPage } from '@/features/bookings/StayPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['checkin.process']}><StayPage direction="in" /></SessionGate>;
}
