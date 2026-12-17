import { SessionGate } from '@/components/SessionGate';
import { PricesPage } from '@/features/pricing/PricesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['unit.manage']}><PricesPage /></SessionGate>;
}
