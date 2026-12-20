import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { OwnerSharePage } from '@/features/ownershare/OwnerSharePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['owner.share.manage', 'owner.share.approve', 'owner.share.pay', 'accounting.view', 'report.financial']}><Suspense><OwnerSharePage /></Suspense></SessionGate>;
}
