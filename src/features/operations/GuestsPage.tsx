'use client';

import { GUEST_COLORS, GUEST_STATUS } from './labels';
import { useState } from 'react';
import Link from 'next/link';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Attachments } from '@/components/Attachments';
import type { Guest } from '@/features/bookings/types';

export function GuestsPage() {
  const { can } = useAuth();
  const filters = useFilters();
  const [editing, setEditing] = useState<Guest | 'new'>();
  const [duplicate, setDuplicate] = useState(false);
  const [justCreated, setJustCreated] = useState(false);
  const { result, pages } = useList<Guest>(`/guests?${filters.params}`);
  const write = useWrite(async (input: Record<string, unknown>) => {
    const result = editing && editing !== 'new'
      ? await patch<Guest>(`/guests/${editing.id}`, input)
      : await post<Guest & { duplicatePhone?: boolean }>('/guests', input);
    return result.data;
  }, (data) => {
    setDuplicate('duplicatePhone' in data && !!data.duplicatePhone);
    // Penyewa baru: tetap buka dialog dalam mode ubah agar dokumen identitas bisa langsung diunggah (opsional).
    if (editing === 'new') { setJustCreated(true); setEditing(data); } else setEditing(undefined);
  });
  const guest = editing === 'new' ? undefined : editing;
  return <>
    <PageHeader title="Penyewa" actions={can('guest.manage') && <button className="btn p" onClick={() => { write.reset(); setJustCreated(false); setEditing('new'); }}>Tambah penyewa</button>} />
    <Card>
      <ListFilters filters={filters} search="Nama atau nomor telepon" status={GUEST_STATUS} periodLabel="Tanggal daftar" />
      {duplicate && <p className="mb-3 text-sm text-muted" role="status">Data disimpan. Nomor telepon ini juga digunakan penyewa lain.</p>}
      <QueryState pending={result.isPending} error={result.error}>
        <DataTable rows={result.data?.data ?? []} columns={[
          { label: 'Nama', render: (row) => can('booking.view') ? <Link className="font-bold text-primary hover:underline" href={`/penyewa/${row.id}`}>{row.fullName}</Link> : <b>{row.fullName}</b> }, { label: 'Telepon', render: (row) => <PhoneLink phone={row.phone} /> },
          { label: 'Email', render: (row) => row.email ?? '—' }, { label: 'Status', render: (row) => <Chip color={GUEST_COLORS[row.status] ?? '--gry'}>{GUEST_STATUS[row.status] ?? row.status}</Chip> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            {can('booking.view') && <Link className="btn s p" href={`/penyewa/${row.id}`}>Perjalanan</Link>}
            {can('guest.manage') && <button className="btn s" onClick={() => { write.reset(); setJustCreated(false); setEditing(row); }}>Ubah</button>}
          </div> },
        ]} />
        {pages}
      </QueryState>
    </Card>
    <Modal open={!!editing} wide={!!guest} title={guest ? (justCreated ? 'Penyewa tersimpan' : 'Ubah penyewa') : 'Tambah penyewa'} onClose={() => setEditing(undefined)}>
      {justCreated && <p className="mb-4 text-sm" role="status">Data penyewa tersimpan. Unggah foto KTP atau dokumen identitas lain di bawah (opsional), lalu tutup dialog.</p>}
      <Form onSubmit={(form) => write.mutate({
        fullName: Text(form, 'fullName'), phone: Text(form, 'phone'), email: Text(form, 'email') || null,
        address: Text(form, 'address'), notes: Text(form, 'notes'), status: Text(form, 'status'),
      })} error={write.error} pending={write.isPending} action="Simpan">
        <label>Nama lengkap<input name="fullName" minLength={2} maxLength={120} required defaultValue={guest?.fullName} /></label>
        <label>Telepon<input name="phone" type="tel" minLength={5} maxLength={30} required defaultValue={guest?.phone} /></label>
        <label>Email<input name="email" type="email" defaultValue={guest?.email} /></label>
        <label>Status<select name="status" defaultValue={guest?.status ?? 'PROSPECTIVE'}><option value="PROSPECTIVE">Calon</option><option value="ACTIVE">Aktif</option><option value="INACTIVE">Nonaktif</option><option value="BLACKLISTED">Diblokir</option></select></label>
        <label>Alamat<textarea name="address" maxLength={300} defaultValue={guest?.address} /></label>
        <label>Catatan<textarea name="notes" maxLength={500} defaultValue={guest?.notes} /></label>
      </Form>
      {guest && <div className="mt-5"><Attachments ownerType="GUEST" ownerId={guest.id} /></div>}
    </Modal>
  </>;
}
