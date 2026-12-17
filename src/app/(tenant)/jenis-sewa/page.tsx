import { SessionGate } from '@/components/SessionGate';
import { RentalTypesPage } from '@/features/pricing/RentalTypesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['unit.manage']}><RentalTypesPage /></SessionGate>;
}
