import { SessionGate } from '@/components/SessionGate';
import { CleanersPage } from '@/features/security/GuardsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['user.manage']}><CleanersPage /></SessionGate>;
}
