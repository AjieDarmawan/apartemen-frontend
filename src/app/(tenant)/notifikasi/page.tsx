import { SessionGate } from '@/components/SessionGate';
import { NotificationsPage } from '@/features/operations/OperationsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['dashboard.view']}><NotificationsPage /></SessionGate>;
}
