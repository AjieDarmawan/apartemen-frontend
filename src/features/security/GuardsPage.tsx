'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { ApiError, del, patch, post } from '@/lib/api';
import { when } from './labels';

type Staff = {
  id: string; name: string; email: string; isActive: boolean; lastLoginAt: string | null; phone: string | null; employeeNo: string | null; supervisorId: string | null;
  roles: { key: string; name: string }[];
};
/** Satu jenis petugas lapangan: role akunnya dan kata-kata di layar. */
type Crew = { role: string; noun: string; subtitle: string };
const GUARD: Crew = { role: 'security', noun: 'satpam', subtitle: 'Satpam di daftar ini bisa login untuk pos jaga, buku tamu, dan patroli' };
const TECHNICIAN: Crew = { role: 'maintenance', noun: 'teknisi', subtitle: 'Teknisi di daftar ini bisa login ke aplikasi Teknisi: menerima tugas perbaikan, notifikasi, dan permintaan suku cadang' };

const CLEANER: Crew = { role: 'housekeeping', noun: 'petugas kebersihan', subtitle: 'Petugas di daftar ini bisa login ke aplikasi HP untuk patroli kebersihan: pindai QR lokasi dan centang checklist-nya' };

/** Master data satpam: akun petugas dengan role Security / Satpam. */
export const GuardsPage = () => <CrewPage crew={GUARD} />;
/** Master data teknisi: akun petugas dengan role Maintenance / Teknisi. */
export const TechniciansPage = () => <CrewPage crew={TECHNICIAN} />;
/** Master data petugas kebersihan: akun dengan role Petugas kebersihan. */
export const CleanersPage = () => <CrewPage crew={CLEANER} />;

function CrewPage({ crew }: { crew: Crew }) {
  const { role: ROLE, noun } = crew;
  const Noun = noun[0].toUpperCase() + noun.slice(1);
  const toast = useToast();
  const staff = useResource<Staff[]>('/users');
  const filters = useFilters();
  const [editing, setEditing] = useState<Staff | 'new'>();
  const [removing, setRemoving] = useState<Staff>();
  const toggle = useWrite((row: Staff) => patch(`/users/${row.id}`, { isActive: !row.isActive }), () => { toast(`Status ${noun} diperbarui`); setRemoving(undefined); });
  const remove = useWrite((row: Staff) => del(`/users/${row.id}`), () => { toast(`${Noun} dihapus`); setRemoving(undefined); });
  const ask = (row: Staff) => { remove.reset(); toggle.reset(); setRemoving(row); };

  const guards = (staff.data ?? []).filter((row) => row.roles.some((role) => role.key === ROLE));
  const q = filters.values.q.trim().toLowerCase();
  const rows = guards.filter((row) => (!filters.values.status || row.isActive === (filters.values.status === 'active'))
    && [row.name, row.email, row.phone, row.phone?.replace('+62', '0'), row.employeeNo].some((value) => value?.toLowerCase().includes(q)));
  const nameOf = (id: string | null) => staff.data?.find((row) => row.id === id)?.name ?? '—';
  const keep = remove.error instanceof ApiError && (remove.error.details as { reason?: string } | undefined)?.reason === 'HAS_HISTORY';

  return <>
    <PageHeader title={`Data ${noun}`} actions={<button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Tambah {noun}</button>} />
    <Card title={staff.data ? `${Noun} (${guards.length})` : Noun} subtitle={crew.subtitle}>
      <ListFilters filters={filters} period={false} search="Nama, ID karyawan, nomor HP, email" status={{ active: 'Aktif', inactive: 'Nonaktif' }} />
      {Boolean(toggle.error) && !removing && <ErrorState error={toggle.error} />}
      <QueryState pending={staff.isPending} error={staff.error}>
        <DataTable rows={rows} empty={guards.length ? `Tidak ada ${noun} yang cocok` : `Belum ada data ${noun}`} columns={[
          { label: 'Nama', render: (row) => <><b>{row.name}</b>{row.employeeNo && <p className="text-xs text-muted">ID {row.employeeNo}</p>}</> },
          { label: 'Nomor HP', render: (row) => <PhoneLink phone={row.phone} /> },
          { label: 'Email login', render: (row) => row.email },
          { label: 'Atasan', render: (row) => nameOf(row.supervisorId) },
          { label: 'Login terakhir', render: (row) => row.lastLoginAt ? when(row.lastLoginAt) : 'Belum pernah' },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => setEditing(row)}>Edit</button>
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
            <button className="btn s d" onClick={() => ask(row)}>Hapus</button>
          </div> },
        ]} />
      </QueryState>
    </Card>
    <Modal side open={!!editing} title={editing === 'new' ? `Tambah ${noun}` : `Edit ${noun}`} onClose={() => setEditing(undefined)}>
      {editing && <GuardForm role={ROLE} guard={editing === 'new' ? undefined : editing} staff={staff.data ?? []} onDone={() => { toast(`Data ${noun} disimpan`); setEditing(undefined); }} />}
    </Modal>
    <Modal open={!!removing} title={`Hapus ${removing?.name ?? noun}?`} onClose={() => setRemoving(undefined)} footer={removing && <>
      <button className="btn" onClick={() => setRemoving(undefined)}>Batal</button>
      {!keep ? <button className="btn d" disabled={remove.isPending} aria-busy={remove.isPending} onClick={() => remove.mutate(removing)}>{remove.isPending ? 'Menghapus…' : 'Hapus permanen'}</button>
        : removing.isActive && <button className="btn p" disabled={toggle.isPending} onClick={() => toggle.mutate(removing)}>Nonaktifkan saja</button>}
    </>}>
      {Boolean(remove.error) ? <ErrorState error={toggle.error ?? remove.error} />
        : <p>Akun {noun} ini dihapus permanen dan tidak bisa dikembalikan. Kalau akunnya sudah pernah dipakai (ada catatan kerja, jadwal, atau notifikasi), {noun} hanya bisa dinonaktifkan.</p>}
    </Modal>
  </>;
}

function GuardForm({ role: ROLE, guard, staff, onDone }: { role: string; guard?: Staff; staff: Staff[]; onDone: () => void }) {
  const supervisors = staff.filter((row) => row.id !== guard?.id && (row.id === guard?.supervisorId || (row.isActive && !row.roles.some((role) => role.key === ROLE))));
  // Akun yang telanjur dibuat tidak dibuat dua kali kalau penyimpanan atasannya gagal.
  const [createdId, setCreatedId] = useState<string>();
  const save = useWrite(async (form: FormData) => {
    const input = { name: Text(form, 'name'), email: Text(form, 'email'), phone: Text(form, 'phone'), employeeNo: Text(form, 'employeeNo') };
    const supervisorId = Text(form, 'supervisorId') || null;
    let id = guard?.id ?? createdId;
    if (!id) {
      id = (await post<{ id: string }>('/users', { ...input, roleKey: ROLE, password: String(form.get('password') ?? '') })).data.id;
      setCreatedId(id);
      if (!supervisorId) return;
    }
    await patch(`/users/${id}/profile`, { ...input, supervisorId });
  }, onDone);
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
    <label>Nama lengkap<input name="name" required minLength={2} maxLength={120} defaultValue={guard?.name} /></label>
    <label>ID karyawan (opsional)<input name="employeeNo" maxLength={40} defaultValue={guard?.employeeNo ?? ''} /></label>
    <label>Nomor HP (opsional)<input name="phone" type="tel" maxLength={30} defaultValue={guard?.phone ?? ''} placeholder="0812…" /></label>
    <label>Atasan (opsional)<select name="supervisorId" defaultValue={guard?.supervisorId ?? ''}><option value="">Belum ditentukan</option>{supervisors.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <label className="md:col-span-2">Email untuk login<input name="email" type="email" required maxLength={160} autoComplete="off" defaultValue={guard?.email} /></label>
    {!guard && <label className="md:col-span-2">Password awal (minimal 10 karakter)<input name="password" type="password" required minLength={10} maxLength={120} autoComplete="new-password" /></label>}
  </Form>;
}
