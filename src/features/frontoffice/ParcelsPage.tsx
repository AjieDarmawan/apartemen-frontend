'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import type { Unit } from '@/features/bookings/types';
import { PARCEL_COLORS, PARCEL_STATUS } from './labels';

type Parcel = {
  id: string; code: string; unitNumber?: string; recipientName: string; courier: string; trackingNo: string | null; description: string; storage: string | null;
  status: string; receivedBy: string; receivedAt: string; pickedUpByName: string | null; handedBy: string | null; handedAt: string | null; notes: string | null;
};
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const waited = (stamp: string) => Math.floor((Date.now() - Date.parse(stamp)) / 86_400_000);

export function ParcelsPage() {
  const toast = useToast();
  const units = useResource<Unit[]>('/units');
  const filters = useFilters({ status: 'RECEIVED' });
  const list = useList<Parcel>(`/parcels?${filters.params}`);
  const users = (list.result.data?.meta?.users ?? {}) as Record<string, string>;
  const [creating, setCreating] = useState(false);
  const [task, setTask] = useState<{ parcel: Parcel; action: 'hand-over' | 'return' }>();
  const save = useWrite((form: FormData) => post<Parcel>('/parcels', {
    unitId: Text(form, 'unitId'), recipientName: Text(form, 'recipientName') || undefined, courier: Text(form, 'courier'),
    trackingNo: Text(form, 'trackingNo') || undefined, description: Text(form, 'description'), storage: Text(form, 'storage') || undefined,
  }), ({ data }) => { toast(`Paket ${data.code} untuk ${data.recipientName} dicatat`); setCreating(false); });
  const finish = useWrite((form: FormData) => post(`/parcels/${task!.parcel.id}/${task!.action}`, task!.action === 'hand-over'
    ? { pickedUpByName: Text(form, 'pickedUpByName'), notes: Text(form, 'notes') || undefined }
    : { notes: Text(form, 'notes') }), () => { toast(task?.action === 'hand-over' ? 'Paket diserahkan' : 'Paket dikembalikan'); setTask(undefined); });

  return <>
    <PageHeader title="Paket titipan" subtitle="Catat titipan kurir untuk penghuni, lalu serahkan saat diambil."
      actions={<button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Terima paket</button>} />
    <div className="space-y-4">
      <Modal side open={creating} title="Terima paket" description="Paket tercatat dengan status Disimpan sampai diambil penerima." onClose={() => { if (!save.isPending) setCreating(false); }}>
        <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Simpan paket">
          <label>Unit tujuan<select name="unitId" required><option value="">Pilih unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
          <label>Nama penerima<input name="recipientName" maxLength={120} placeholder="Kosongkan bila untuk penghuni unit" /></label>
          <label>Kurir / pengirim<input name="courier" required minLength={2} maxLength={60} placeholder="JNE, SiCepat, Gojek, …" /></label>
          <label>No. resi<input name="trackingNo" maxLength={60} /></label>
          <label>Isi / jenis barang<input name="description" required minLength={2} maxLength={200} placeholder="Kardus kecil, dokumen, makanan" /></label>
          <label>Disimpan di<input name="storage" maxLength={60} placeholder="Rak A, loker 3" /></label>
        </Form>
      </Modal>
      <Card title="Daftar paket">
        <ListFilters filters={filters} search="Nomor, penerima, kurir, atau resi" status={PARCEL_STATUS} periodLabel="Tanggal terima" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
          <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada paket" columns={[
            { label: 'Paket', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{when(row.receivedAt)}{users[row.receivedBy] && ` · ${users[row.receivedBy]}`}</p></> },
            { label: 'Penerima', render: (row) => <>{row.recipientName}<p className="text-xs text-muted">Unit {row.unitNumber}</p></> },
            { label: 'Barang', render: (row) => <>{row.description}<p className="text-xs text-muted">{row.courier}{row.trackingNo && ` · ${row.trackingNo}`}{row.storage && ` · ${row.storage}`}</p></> },
            { label: 'Status', render: (row) => <><Chip color={PARCEL_COLORS[row.status] ?? '--gry'}>{PARCEL_STATUS[row.status] ?? row.status}</Chip>
              {row.status === 'RECEIVED' && waited(row.receivedAt) >= 2 && <p className={`text-xs ${waited(row.receivedAt) >= 7 ? 'text-danger font-semibold' : 'text-muted'}`}>Sudah {waited(row.receivedAt)} hari</p>}
              {row.handedAt && <p className="text-xs text-muted">{when(row.handedAt)}{row.pickedUpByName && ` · diambil ${row.pickedUpByName}`}{row.notes && ` · ${row.notes}`}</p>}</> },
            { label: 'Aksi', render: (row) => row.status === 'RECEIVED' && <div className="flex flex-wrap gap-2">
              <button className="btn s p" onClick={() => { finish.reset(); setTask({ parcel: row, action: 'hand-over' }); }}>Serahkan</button>
              <button className="btn s" onClick={() => { finish.reset(); setTask({ parcel: row, action: 'return' }); }}>Kembalikan</button>
            </div> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    <Modal open={!!task} title={task && `${task.action === 'hand-over' ? 'Serahkan' : 'Kembalikan'} ${task.parcel.code}`} onClose={() => { if (!finish.isPending) setTask(undefined); }}>
      {task && <Form onSubmit={(form) => finish.mutate(form)} pending={finish.isPending} error={finish.error} action={task.action === 'hand-over' ? 'Paket sudah diserahkan' : 'Paket dikembalikan'}>
        <p className="text-sm text-muted md:col-span-2">{task.parcel.description} untuk {task.parcel.recipientName} (unit {task.parcel.unitNumber}).</p>
        {task.action === 'hand-over'
          ? <><label>Diambil oleh<input name="pickedUpByName" required minLength={2} maxLength={120} defaultValue={task.parcel.recipientName} /></label>
            <label>Catatan<input name="notes" maxLength={300} placeholder="Mis. diwakilkan, cek KTP" /></label></>
          : <label className="md:col-span-2">Alasan dikembalikan<input name="notes" required minLength={3} maxLength={300} placeholder="Salah alamat, penerima tidak dikenal" /></label>}
      </Form>}
    </Modal>
  </>;
}
