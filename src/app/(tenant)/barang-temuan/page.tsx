import { SessionGate } from '@/components/SessionGate';
import { LostFoundPage } from '@/features/security/LostFoundPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['lostfound.manage']}><LostFoundPage /></SessionGate>;
}
