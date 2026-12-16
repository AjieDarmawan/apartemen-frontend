'use client';

import { useState } from 'react';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Unit } from '@/features/bookings/types';
import { PRIORITIES } from '@/features/operations/labels';
import { CHANNELS, COMPLAINT_CATEGORIES, COMPLAINT_COLORS, COMPLAINT_STATUS } from './labels';

type Complaint = {
  id: string; code: string; unitNumber: string | null; reporterName: string; channel: string; category: string; priority: string; description: string;
  status: string; assignedTo: string | null; maintenanceTicketId: string | null; resolution: string | null; resolvedBy: string | null; resolvedAt: string | null;
  createdBy: string; createdAt: string;
};
const PRIORITY_COLORS: Record<string, string> = { LOW: '--gry', NORMAL: '--blu', HIGH: '--amb', URGENT: '--red' };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function ComplaintsPage() {
  const { can, user } = useAuth();
  const toast = useToast();
  const units = useResource<Unit[]>('/units');
  const filters = useFilters({ status: 'OPEN,IN_PROGRESS' }, 'category');
  const list = useList<Complaint>(`/complaints?${filters.params}`);
  const users = (list.result.data?.meta?.users ?? {}) as Record<string, string>;
  const [formKey, setFormKey] = useState(0);
  const [resolving, setResolving] = useState<Complaint>();
  const save = useWrite((form: FormData) => post<Complaint>('/complaints', {
    unitId: Text(form, 'unitId') || undefined, reporterName: Text(form, 'reporterName') || undefined, channel: Text(form, 'channel'),
    category: Text(form, 'category'), priority: Text(form, 'priority'), description: Text(form, 'description'),
  }), ({ data }) => { toast(`Komplain ${data.code} dicatat`); setFormKey((key) => key + 1); });
  const act = useWrite(({ id, action }: { id: string; action: 'progress' | 'maintenance' }) =>
    post<Complaint>(`/complaints/${id}/${action}`, action === 'progress' ? { assignedTo: user?.id } : {}),
  ({ data }) => toast(data.maintenanceTicketId ? `Tiket maintenance dibuat untuk ${data.code}` : `${data.code} sedang Anda tangani`));
  const resolve = useWrite((resolution: string) => post(`/complaints/${resolving!.id}/resolve`, { resolution }), () => { toast('Komplain diselesaikan'); setResolving(undefined); });

  return <>
    <PageHeader title="Komplain" subtitle="Catat keluhan penghuni atau tamu, tangani, dan tutup dengan penyelesaiannya." />
    <div className="space-y-4">
      <Card title="Catat komplain">
        <Form key={formKey} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Simpan komplain">
          <label>Unit<select name="unitId"><option value="">Area umum / tanpa unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
          <label>Nama pelapor<input name="reporterName" maxLength={120} placeholder="Kosongkan bila pelapor penghuni unit" /></label>
          <label>Kategori<select name="category" required defaultValue="FACILITY">{Object.entries(COMPLAINT_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Prioritas<select name="priority" defaultValue="NORMAL">{Object.entries(PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Diterima lewat<select name="channel" defaultValue="WALK_IN">{Object.entries(CHANNELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="md:col-span-2">Keluhan<textarea name="description" required minLength={3} maxLength={1000} placeholder="Apa masalahnya, sejak kapan, di mana" /></label>
        </Form>
      </Card>
      <Card title="Daftar komplain">
        <ListFilters filters={filters} search="Nomor, pelapor, atau keluhan" periodLabel="Tanggal lapor"
          status={[['OPEN,IN_PROGRESS', 'Belum selesai'], ...Object.entries(COMPLAINT_STATUS)]} kind={{ label: 'Kategori', options: COMPLAINT_CATEGORIES }} />
        <QueryState pending={list.result.isPending} error={list.result.error}>
          {act.error && <ErrorState error={act.error} />}
          <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada komplain" columns={[
            { label: 'Komplain', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{when(row.createdAt)} · {CHANNELS[row.channel] ?? row.channel}</p></> },
            { label: 'Pelapor', render: (row) => <>{row.reporterName}<p className="text-xs text-muted">{row.unitNumber ? `Unit ${row.unitNumber}` : 'Area umum'}</p></> },
            { label: 'Keluhan', render: (row) => <div className="max-w-sm"><p className="text-xs text-muted">{COMPLAINT_CATEGORIES[row.category] ?? row.category}</p>{row.description}
              {row.resolution && <p className="mt-1 text-xs"><b>Penyelesaian:</b> {row.resolution}{row.resolvedBy && users[row.resolvedBy] && ` · ${users[row.resolvedBy]}`}</p>}</div> },
            { label: 'Prioritas', render: (row) => <Chip color={PRIORITY_COLORS[row.priority] ?? '--gry'}>{PRIORITIES[row.priority] ?? row.priority}</Chip> },
            { label: 'Status', render: (row) => <><Chip color={COMPLAINT_COLORS[row.status] ?? '--gry'}>{COMPLAINT_STATUS[row.status] ?? row.status}</Chip>
              {row.assignedTo && users[row.assignedTo] && row.status !== 'RESOLVED' && <p className="text-xs text-muted">{users[row.assignedTo]}</p>}
              {row.maintenanceTicketId && <p className="text-xs text-muted">Ada tiket maintenance</p>}</> },
            { label: 'Aksi', render: (row) => row.status !== 'RESOLVED' && <div className="flex flex-wrap gap-2">
              {row.status === 'OPEN' && <button className="btn s" disabled={act.isPending} onClick={() => act.mutate({ id: row.id, action: 'progress' })}>Tangani</button>}
              {row.unitNumber && !row.maintenanceTicketId && can('maintenance.create') && <button className="btn s" disabled={act.isPending} title="Teruskan ke teknisi sebagai tiket maintenance"
                onClick={() => act.mutate({ id: row.id, action: 'maintenance' })}>Jadikan tiket</button>}
              <button className="btn s p" onClick={() => { resolve.reset(); setResolving(row); }}>Selesaikan</button>
            </div> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    <Modal open={!!resolving} title={resolving && `Selesaikan ${resolving.code}`} onClose={() => { if (!resolve.isPending) setResolving(undefined); }}>
      {resolving && <Form onSubmit={(form) => resolve.mutate(Text(form, 'resolution'))} pending={resolve.isPending} error={resolve.error} action="Tandai selesai">
        <p className="text-sm text-muted md:col-span-2">{resolving.reporterName}: {resolving.description}</p>
        <label className="md:col-span-2">Penyelesaian<textarea name="resolution" required minLength={3} maxLength={1000} placeholder="Apa yang sudah dilakukan dan sudah dikonfirmasi ke pelapor" /></label>
      </Form>}
    </Modal>
  </>;
}
