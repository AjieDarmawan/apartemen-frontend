import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { UsersPage } from '@/features/misc/UsersPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['user.manage']}><Suspense><UsersPage /></Suspense></SessionGate>;
}
