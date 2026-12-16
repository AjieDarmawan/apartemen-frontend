import { SessionGate } from '@/components/SessionGate';
import { PageHeader } from '@/components/ui';
import { AppearanceSettings } from '@/features/settings/AppearanceSettings';
import { ChangePassword } from '@/features/settings/ChangePassword';

export default function Page() {
  return <SessionGate scope="PLATFORM">
    <PageHeader title="Pengaturan" />
    <div className="space-y-5">
      <AppearanceSettings />
      <ChangePassword />
    </div>
  </SessionGate>;
}
