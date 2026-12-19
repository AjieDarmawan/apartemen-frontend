import { SessionGate } from '@/components/SessionGate';
import { ShiftsPage } from '@/features/security/ShiftsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['security.manage', 'security.patrol', 'housekeeping.manage', 'housekeeping.task']}><ShiftsPage /></SessionGate>;
}
