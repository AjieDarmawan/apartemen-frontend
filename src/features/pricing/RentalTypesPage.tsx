'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { del, patch, post } from '@/lib/api';
import { lengthOf, type RentalType } from './types';

/** Master jenis sewa: pilihan lama sewa yang muncul saat mengisi harga dan membuat booking. */
export function RentalTypesPage() {
  const toast = useToast();
  const list = useResource<RentalType[]>('/rental-types');
  const [editing, setEditing] = useState<RentalType | 'new'>();
  const [removing, setRemoving] = useState<RentalType>();
  const save = useWrite((form: FormData) => {
    const input = { name: Text(form, 'name'), ...(form.has('length') ? { length: NumberField(form, 'length'), basis: Text(form, 'basis') } : {}) };
    return editing === 'new' ? post('/rental-types', input) : patch(`/rental-types/${editing!.id}`, input);
  }, () => { toast('Jenis sewa disimpan'); setEditing(undefined); });
  const toggle = useWrite((row: RentalType) => patch(`/rental-types/${row.id}`, { isActive: !row.isActive }), () => toast('Status jenis sewa diperbarui'));
  const remove = useWrite((row: RentalType) => del(`/rental-types/${row.id}`), () => { toast('Jenis sewa dihapus'); setRemoving(undefined); });
  const edit = (row: RentalType | 'new') => { save.reset(); setEditing(row); };
  const current = editing === 'new' ? undefined : editing;

  return <>
    <PageHeader title="Jenis sewa" actions={<button className="btn p" onClick={() => edit('new')}><Plus size={17} aria-hidden />Tambah jenis sewa</button>} />
    <Card title="Jenis sewa" subtitle="Harga dan deposit untuk tiap jenis diisi di menu Harga sewa" actions={<Link className="btn s" href="/harga">Buka Harga sewa</Link>}>
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={list.isPending} error={list.error}>
        <DataTable rows={list.data ?? []} empty="Belum ada jenis sewa" columns={[
          { label: 'Nama', render: (row) => <b>{row.name}</b> },
          { label: 'Lama satu periode', render: lengthOf },
          { label: 'Dipakai', render: (row) => row.bookings ? `${row.bookings} booking` : 'Belum pernah' },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => edit(row)}>Edit</button>
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
            {!row.bookings && <button className="btn s d" onClick={() => { remove.reset(); setRemoving(row); }}>Hapus</button>}
          </div> },
        ]} />
      </QueryState>
      <p className="mt-4 text-sm text-muted">Selain daftar ini, booking selalu bisa memakai Periode khusus: tanggal selesai bebas dan dihitung dengan harga per malam.</p>
    </Card>
    <Modal open={!!editing} title={current ? `Edit ${current.name}` : 'Tambah jenis sewa'} onClose={() => setEditing(undefined)}>
      {editing && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
        <label className="md:col-span-2">Nama<input name="name" required minLength={2} maxLength={40} defaultValue={current?.name} placeholder="Mis. Tahunan" /></label>
        {current?.bookings ? <p className="md:col-span-2">Lama satu periode {lengthOf(current)}. Tidak bisa diubah karena sudah dipakai booking.</p> : <>
          <label>Lama satu periode<input name="length" type="number" min={1} max={60} required defaultValue={current?.length ?? 1} /></label>
          <label>Satuan<select name="basis" defaultValue={current?.basis ?? 'MONTHLY'}><option value="DAILY">Malam</option><option value="WEEKLY">Minggu</option><option value="MONTHLY">Bulan</option></select></label>
          <p className="text-sm text-muted md:col-span-2">Contoh: Tahunan diisi 12 bulan, 3 Bulanan diisi 3 bulan.</p>
        </>}
      </Form>}
    </Modal>
    <Modal open={!!removing} title={`Hapus ${removing?.name ?? ''}?`} onClose={() => setRemoving(undefined)} footer={removing && <>
      <button className="btn" onClick={() => setRemoving(undefined)}>Batal</button>
      <button className="btn d" disabled={remove.isPending} aria-busy={remove.isPending} onClick={() => remove.mutate(removing)}>{remove.isPending ? 'Menghapus…' : 'Hapus permanen'}</button>
    </>}>
      {remove.error ? <ErrorState error={remove.error} /> : <p>Semua harga dan deposit yang sudah diisi untuk jenis sewa ini ikut terhapus.</p>}
    </Modal>
  </>;
}
