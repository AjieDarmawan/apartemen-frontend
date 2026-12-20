import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { ReceivablesPage } from '@/features/receivables/ReceivablesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['ar.adjust', 'ar.writeoff', 'accounting.view', 'report.financial']}><Suspense><ReceivablesPage /></Suspense></SessionGate>;
}
