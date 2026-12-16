import { SessionGate } from '@/components/SessionGate';
import { GuestsPage } from '@/features/operations/GuestsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['guest.view']}><GuestsPage /></SessionGate>;
}
