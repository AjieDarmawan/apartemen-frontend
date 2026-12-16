import { SessionGate } from '@/components/SessionGate';
import { CompanyProfilePage } from '@/features/company/CompanyProfilePage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['settings.manage']}><CompanyProfilePage /></SessionGate>;
}
