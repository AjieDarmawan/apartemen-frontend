'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';

export type PatrolType = {
  id: string; name: string; checklist: string[]; roleIds: string[]; roles: { id: string; name: string }[]; sort: number; isActive: boolean; checkpoints: number;
};

/** Kategori aktivitas yang boleh dijalankan user ini; all = semua untuk pengelola, termasuk yang nonaktif. */
export const usePatrolTypes = (all = false) => useResource<PatrolType[]>(`/patrol/types${all ? '?all=1' : ''}`);

/** Satu item per baris, tanpa baris kosong. */
export const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** Pilihan kategori aktivitas. Tampil hanya bila ada lebih dari satu jenis, kecuali `always`. */
export function TypeSelect({ types, value, onChange, all, label = 'Kategori aktivitas', always }: {
  types?: PatrolType[]; value: string; onChange: (id: string) => void; all?: string; label?: string; always?: boolean;
}) {
  if (!types || (!always && !all && types.length < 2)) return null;
  return <label>{label}<select value={value} onChange={(event) => onChange(event.target.value)} required={!all}>
    {all !== undefined && <option value="">{all}</option>}
    {types.map((type) => <option key={type.id} value={type.id}>{type.name}{type.isActive ? '' : ' (nonaktif)'}</option>)}
  </select></label>;
}

/** Master kategori aktivitas: keamanan, kebersihan, dan jenis lain, masing-masing dengan checklist bawaan dan role petugasnya. */
export function PatrolTypesTab() {
  const toast = useToast();
  const types = usePatrolTypes(true);
  const [editing, setEditing] = useState<PatrolType | 'new'>();
  const toggle = useWrite((row: PatrolType) => patch(`/patrol/types/${row.id}`, { isActive: !row.isActive }), () => toast('Kategori aktivitas diperbarui'));
  return <div className="space-y-4">
    <Card title="Kategori aktivitas" actions={<button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Tambah kategori</button>}>
      <p className="note mb-3">Patroli tidak hanya untuk satpam. Tiap kategori punya checklist bawaan yang otomatis terisi saat membuat lokasi patroli (bisa diubah per lokasi), dan role yang menjalankannya. Petugas hanya melihat lokasi, jadwal, dan ronde dari kategori untuk role-nya.</p>
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={types.isPending} error={types.error}>
        <DataTable rows={types.data ?? []} empty="Belum ada kategori aktivitas" columns={[
          { label: 'Kategori', render: (row) => <b>{row.name}</b> },
          { label: 'Dijalankan oleh', render: (row) => row.roles.length ? <div className="flex max-w-xs flex-wrap gap-1">{row.roles.map((role) => <Chip key={role.id} color="--blu">{role.name}</Chip>)}</div> : <span className="text-muted">Semua petugas patroli</span> },
          { label: 'Checklist bawaan', render: (row) => <ul className="max-w-sm text-sm">{row.checklist.map((item) => <li key={item}>• {item}</li>)}</ul> },
          { label: 'Lokasi aktif', render: (row) => row.checkpoints },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div> },
        ]} />
      </QueryState>
    </Card>
    <Modal side open={!!editing} title={editing === 'new' ? 'Kategori aktivitas baru' : 'Ubah kategori aktivitas'} onClose={() => setEditing(undefined)}>
      {editing && <TypeForm type={editing === 'new' ? undefined : editing} next={(types.data?.length ?? 0)} onDone={() => { toast('Kategori aktivitas disimpan'); setEditing(undefined); }} />}
    </Modal>
  </div>;
}

function TypeForm({ type, next, onDone }: { type?: PatrolType; next: number; onDone: () => void }) {
  const roles = useResource<{ id: string; key: string; name: string }[]>('/patrol/types/roles');
  const [picked, setPicked] = useState(type?.roleIds ?? []);
  const save = useWrite((form: FormData) => {
    const input = { name: Text(form, 'name'), checklist: lines(Text(form, 'checklist')), roleIds: picked, sort: NumberField(form, 'sort') || 0 };
    return type ? patch(`/patrol/types/${type.id}`, input) : post('/patrol/types', input);
  }, onDone);
  // Role yang sudah dipilih tetap tampil walau kini tidak punya akses patroli, supaya bisa dilepas.
  const options = [...(roles.data ?? []), ...(type?.roles ?? []).filter((role) => !roles.data?.some((row) => row.id === role.id)).map((role) => ({ ...role, key: '' }))];
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? roles.error} action="Simpan">
    <label>Nama kategori<input name="name" required minLength={2} maxLength={60} defaultValue={type?.name} placeholder="Kebersihan" /></label>
    <label>Urutan<input name="sort" type="number" min={0} max={999} defaultValue={type?.sort ?? next} /></label>
    <fieldset className="md:col-span-2">
      <legend className="mb-1 font-bold">Dijalankan oleh</legend>
      <p className="note mb-2">Kosongkan bila semua petugas yang punya akses patroli boleh menjalankannya. Pengelola patroli selalu bisa menjalankan semua kategori.</p>
      <div className="flex flex-wrap gap-2">{options.map((role) => { const on = picked.includes(role.id); return <button key={role.id} type="button" aria-pressed={on} className={`btn s${on ? ' p' : ''}`}
        onClick={() => setPicked(on ? picked.filter((id) => id !== role.id) : [...picked, role.id])}>{role.name}</button>; })}</div>
    </fieldset>
    <label className="md:col-span-2">Checklist bawaan (satu item per baris, maksimal 15)<textarea name="checklist" rows={6} required maxLength={2000} defaultValue={type?.checklist.join('\n')}
      placeholder={'Lantai bersih dan kering\nTempat sampah tidak penuh'} /></label>
    {type && <p className="note md:col-span-2">Lokasi yang checklist-nya belum diubah sendiri ikut memakai checklist baru ini.</p>}
  </Form>;
}
