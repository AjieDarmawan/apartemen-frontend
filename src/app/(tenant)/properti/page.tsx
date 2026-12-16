import { SessionGate } from '@/components/SessionGate';
import { PropertiesPage } from '@/features/properties/PropertiesPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['property.manage']}><PropertiesPage /></SessionGate>;
}
