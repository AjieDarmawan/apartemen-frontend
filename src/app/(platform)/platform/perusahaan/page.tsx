import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { CompaniesPage } from '@/features/platform/CompaniesPage';

export default function Page() {
  return <SessionGate scope="PLATFORM" permissions={['platform.company.manage']}><Suspense><CompaniesPage /></Suspense></SessionGate>;
}
