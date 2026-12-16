import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { AssetsPage } from '@/features/assets/AssetsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['asset.view']}><Suspense><AssetsPage /></Suspense></SessionGate>;
}
