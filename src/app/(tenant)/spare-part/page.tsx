import { SessionGate } from '@/components/SessionGate';
import { SparePartsPage } from '@/features/spareparts/SparePartsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['sparepart.manage']}><SparePartsPage /></SessionGate>;
}
