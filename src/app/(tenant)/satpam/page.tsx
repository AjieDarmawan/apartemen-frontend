import { SessionGate } from '@/components/SessionGate';
import { GuardsPage } from '@/features/security/GuardsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['user.manage']}><GuardsPage /></SessionGate>;
}
