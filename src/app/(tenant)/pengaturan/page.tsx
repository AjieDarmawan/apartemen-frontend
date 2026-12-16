import { SessionGate } from '@/components/SessionGate';
import { SettingsPage } from '@/features/operations/OperationsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['settings.manage']}><SettingsPage /></SessionGate>;
}
