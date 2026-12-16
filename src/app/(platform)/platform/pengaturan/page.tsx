import { SessionGate } from '@/components/SessionGate';
import { PageHeader } from '@/components/ui';
import { AppearanceSettings } from '@/features/settings/AppearanceSettings';

export default function Page() {
  return <SessionGate scope="PLATFORM">
    <PageHeader title="Pengaturan" />
    <AppearanceSettings />
  </SessionGate>;
}
