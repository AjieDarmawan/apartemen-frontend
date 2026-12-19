import { SessionGate } from '@/components/SessionGate';
import { SlaPage } from '@/features/reports/SlaPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['report.operational', 'housekeeping.manage', 'security.manage']}><SlaPage /></SessionGate>;
}
