import { SessionGate } from '@/components/SessionGate';
import { ParcelsPage } from '@/features/frontoffice/ParcelsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['parcel.manage']}><ParcelsPage /></SessionGate>;
}
