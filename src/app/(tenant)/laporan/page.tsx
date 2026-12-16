import { SessionGate } from '@/components/SessionGate';
import { ReportsPage } from '@/features/operations/ReportsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['report.financial', 'report.operational']}><ReportsPage /></SessionGate>;
}
