import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { FinancialReportsPage } from '@/features/accounting/FinancialReportsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['accounting.view', 'report.financial']}><Suspense><FinancialReportsPage /></Suspense></SessionGate>;
}
