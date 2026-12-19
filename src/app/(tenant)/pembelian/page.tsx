import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { PurchasingPage } from '@/features/purchasing/PurchasingPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['purchase.request', 'purchase.order', 'purchase.approve', 'purchase.approve.high', 'purchase.receive', 'vendor.manage', 'bill.manage', 'bill.pay', 'accounting.view']}><Suspense><PurchasingPage /></Suspense></SessionGate>;
}
