import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { FinancePage } from '@/features/finance/FinancePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['invoice.view']}><Suspense><FinancePage /></Suspense></SessionGate>;
}
