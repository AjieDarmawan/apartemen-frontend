import { Suspense } from 'react';
import { SessionGate } from '@/components/SessionGate';
import { ProjectsPage } from '@/features/projects/ProjectsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['project.manage', 'project.approve', 'bill.manage', 'purchase.order', 'accounting.view']}><Suspense><ProjectsPage /></Suspense></SessionGate>;
}
