import { SessionGate } from '@/components/SessionGate';
import { GatePage } from '@/features/security/GatePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['gate.log']}><GatePage /></SessionGate>;
}
