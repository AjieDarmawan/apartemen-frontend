import { SessionGate } from '@/components/SessionGate';
import { IncidentsPage } from '@/features/security/IncidentsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['incident.report']}><IncidentsPage /></SessionGate>;
}
