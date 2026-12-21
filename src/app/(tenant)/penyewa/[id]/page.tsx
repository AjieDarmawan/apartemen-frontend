import { SessionGate } from '@/components/SessionGate';
import { GuestJourneyPage } from '@/features/operations/GuestJourneyPage';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SessionGate scope="TENANT" permissions={['guest.view']}><GuestJourneyPage key={id} id={id} /></SessionGate>;
}
