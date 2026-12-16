import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { DepositPage } from '@/features/finance/FinancePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['deposit.refund.approve']}><Suspense><DepositPage /></Suspense></SessionGate>;
}
