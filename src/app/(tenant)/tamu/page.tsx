import { SessionGate } from '@/components/SessionGate';
import { VisitorsPage } from '@/features/operations/OperationsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['visitor.manage']}><VisitorsPage /></SessionGate>;
}
