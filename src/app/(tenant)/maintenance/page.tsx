import { SessionGate } from '@/components/SessionGate';
import { MaintenancePage } from '@/features/operations/OperationsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['maintenance.create', 'maintenance.manage']}><MaintenancePage /></SessionGate>;
}
