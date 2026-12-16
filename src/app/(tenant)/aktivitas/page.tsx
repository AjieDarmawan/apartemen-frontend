import { SessionGate } from '@/components/SessionGate';
import { ActivityPage } from '@/features/frontoffice/ActivityPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['activity.view']}><ActivityPage /></SessionGate>;
}
