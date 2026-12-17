'use client';

import { Chip } from '@/components/ui';
import { QueryState, useResource } from '@/components/Workspace';
import { itemText, REQUEST_COLORS, REQUEST_STATUS, type PartRequest } from '@/features/spareparts/labels';

type History = { updates: { id: string; message: string; actorId: string | null; occurredAt: string }[]; parts: PartRequest[]; users: Record<string, string> };

/** Riwayat pengerjaan dan suku cadang satu tiket, termasuk yang dikirim dari aplikasi Teknisi. */
export function TicketHistory({ ticketId }: { ticketId: string }) {
  const history = useResource<History>(`/maintenance-tickets/${ticketId}/history`);
  return <section><h3 className="mb-2 font-bold">Riwayat pengerjaan</h3>
    <QueryState pending={history.isPending} error={history.error}>
      {history.data?.updates.length ? <ol className="space-y-3 border-l border-[var(--line)] pl-4">{history.data.updates.map((row) => <li key={row.id}>{row.message}
        <p className="text-xs text-muted">{new Date(row.occurredAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}{row.actorId && history.data!.users[row.actorId] && ` · ${history.data!.users[row.actorId]}`}</p></li>)}</ol>
        : <p className="text-sm text-muted">Belum ada yang dicatat.</p>}
      {(history.data?.parts.length ?? 0) > 0 && <><h3 className="mb-2 mt-5 font-bold">Suku cadang</h3>
        <ul className="space-y-2">{history.data!.parts.map((row) => <li key={row.id}><b>{row.code}</b> <Chip color={REQUEST_COLORS[row.status] ?? '--gry'}>{REQUEST_STATUS[row.status] ?? row.status}</Chip><p className="text-sm">{row.items.map(itemText).join(', ')}</p></li>)}</ul></>}
    </QueryState>
  </section>;
}
