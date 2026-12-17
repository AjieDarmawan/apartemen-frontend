import { SessionGate } from '@/components/SessionGate';
import { AnnouncementsPage } from '@/features/announcements/AnnouncementsPage';

export default function Page() {
  return <SessionGate scope="TENANT" permissions={['announcement.manage']}><AnnouncementsPage /></SessionGate>;
}
