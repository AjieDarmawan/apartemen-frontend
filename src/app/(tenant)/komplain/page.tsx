import { SessionGate } from '@/components/SessionGate';
import { ComplaintsPage } from '@/features/frontoffice/ComplaintsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['complaint.manage']}><ComplaintsPage /></SessionGate>;
}
