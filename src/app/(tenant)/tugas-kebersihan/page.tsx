import { SessionGate } from '@/components/SessionGate';
import { HousekeepingPage } from '@/features/housekeeping/HousekeepingPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['housekeeping.manage', 'housekeeping.task']}><HousekeepingPage /></SessionGate>;
}
