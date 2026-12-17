import { SessionGate } from '@/components/SessionGate';
import { TechniciansPage } from '@/features/security/GuardsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['user.manage']}><TechniciansPage /></SessionGate>;
}
