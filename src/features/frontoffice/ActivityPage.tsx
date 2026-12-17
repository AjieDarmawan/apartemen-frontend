'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, PageHeader } from '@/components/ui';
import { DataTable, QueryState, useList } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { actionLabel, ENTITY_TYPES } from './labels';

type Log = { id: string; actorUserId: string | null; action: string; entityType: string; entityId: string | null; reason: string | null; createdAt: string };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'medium' });

/** Jejak kerja petugas dari audit log: siapa melakukan apa, kapan. */
export function ActivityPage() {
  const filters = useFilters({}, 'entityType');
  const [userId, setUserId] = useState('');
  if (userId) filters.params.set('userId', userId);
  const list = useList<Log>(`/activity-logs?${filters.params}`);
  const meta = list.result.data?.meta as { users?: Record<string, string>; staff?: { id: string; name: string }[] } | undefined;
  const users = meta?.users ?? {};

  return <>
    <PageHeader title="Riwayat aktivitas" subtitle="Siapa melakukan apa dan kapan. Tidak bisa diubah atau dihapus." />
    <Card>
      <div className="mb-3 max-w-xs">
        <label>Petugas<select value={userId} onChange={(event) => setUserId(event.target.value)}>
          <option value="">Semua petugas</option>{meta?.staff?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select></label>
      </div>
      <ListFilters filters={filters} search="Aksi atau alasan, mis. PAYMENT" kind={{ label: 'Data', options: ENTITY_TYPES }} periodLabel="Tanggal" />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada aktivitas" columns={[
          { label: 'Waktu', render: (row) => <span className="whitespace-nowrap">{when(row.createdAt)}</span> },
          { label: 'Petugas', render: (row) => row.actorUserId ? users[row.actorUserId] ?? '—' : <span className="text-muted">Sistem</span> },
          { label: 'Aksi', render: (row) => <><b>{actionLabel(row.action)}</b><p className="text-xs text-muted">{row.action}</p></> },
          { label: 'Data', render: (row) => row.entityType === 'booking' && row.entityId
            ? <Link href={`/booking/${row.entityId}`} className="underline-offset-2 hover:underline">{ENTITY_TYPES.booking}</Link>
            : ENTITY_TYPES[row.entityType] ?? row.entityType },
          { label: 'Keterangan', render: (row) => <p className="max-w-sm text-sm">{row.reason ?? '—'}</p> },
        ]} />{list.pages}
      </QueryState>
    </Card>
  </>;
}
