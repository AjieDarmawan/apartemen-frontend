'use client';

import Link from 'next/link';
import { Chip, Modal } from '@/components/ui';
import { DataTable, QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';

type Occupant = {
  id: string; kind: 'TENANT' | 'OWNER'; name: string; guestId: string | null; bookingId: string | null; bookingCode: string | null; current: boolean;
  nights: number | null; from: string; to: string | null; until: string | null; occupants: number | null;
};

/** Siapa saja yang pernah tinggal di satu unit. Nama penyewa membuka perjalanannya. */
export function UnitOccupants({ id, onOpen }: { id: string; onOpen?: () => void }) {
  const { can } = useAuth();
  const query = useResource<{ occupants: Occupant[] }>(`/units/${id}/occupants`);
  return <QueryState pending={query.isPending} error={query.error}>
    <DataTable rows={query.data?.occupants ?? []} empty="Belum pernah ada yang tinggal di unit ini" columns={[
      { label: 'Nama', render: (row) => <>{row.guestId && can('booking.view') ? <Link className="font-bold text-primary hover:underline" href={`/penyewa/${row.guestId}`} onClick={onOpen}>{row.name}</Link> : <b>{row.name}</b>}
        <p className="text-xs text-muted">{row.kind === 'OWNER' ? 'Pemilik, tinggal di unitnya' : `${row.bookingCode} · ${row.occupants} orang`}</p></> },
      { label: 'Tinggal', render: (row) => <>{fd(row.from, true)} – {row.to ? fd(row.to, true) : 'sekarang'}
        {row.nights !== null && <p className="text-xs text-muted">{row.nights} malam{row.current && row.until && ` · sewa sampai ${fd(row.until, true)}`}</p>}</> },
      { label: 'Status', render: (row) => <Chip color={row.current ? '--grn' : '--gry'}>{row.current ? 'Menghuni' : 'Sudah keluar'}</Chip> },
    ]} />
  </QueryState>;
}

export function UnitOccupantsDialog({ unit, onClose }: { unit?: { id: string; number: string }; onClose: () => void }) {
  return <Modal wide open={!!unit} title={unit && `Pernah tinggal di unit ${unit.number}`} onClose={onClose}>
    {unit && <UnitOccupants id={unit.id} onOpen={onClose} />}
  </Modal>;
}
