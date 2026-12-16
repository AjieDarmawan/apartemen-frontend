import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { BillingPage } from '@/features/building/BillingPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['building.billing', 'meter.record']}><Suspense><BillingPage /></Suspense></SessionGate>;
}
