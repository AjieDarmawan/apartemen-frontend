import { SessionGate } from '@/components/SessionGate';
import { BillingPage } from '@/features/platform/BillingPage';

export default function Page() {
  return <SessionGate scope="PLATFORM" permissions={['platform.subscription.manage']}><BillingPage /></SessionGate>;
}
