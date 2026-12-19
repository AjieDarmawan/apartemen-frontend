import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { AccountingPage } from '@/features/accounting/AccountingPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['accounting.view', 'accounting.settings']}><Suspense><AccountingPage /></Suspense></SessionGate>;
}
