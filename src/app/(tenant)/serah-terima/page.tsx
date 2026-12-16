import { SessionGate } from '@/components/SessionGate';
import { ShiftHandoverPage } from '@/features/frontoffice/ShiftHandoverPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['shift.handover']}><ShiftHandoverPage /></SessionGate>;
}
