import { SessionGate } from '@/components/SessionGate';
import { FinancePage } from '@/features/finance/FinancePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['invoice.view']}><FinancePage /></SessionGate>;
}
