import { SessionGate } from '@/components/SessionGate';
import { PricingPage } from '@/features/properties/PricingPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['settings.manage']}><PricingPage /></SessionGate>;
}
