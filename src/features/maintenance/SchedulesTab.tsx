'use client';

import { useState } from 'react';
import { Card, Chip, Empty, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';
import type { Unit } from '@/features/bookings/types';
import type { AssetOption } from '@/features/assets/types';
import { INTERVAL_UNITS, MAINTENANCE_CATEGORIES, PRIORITIES } from '@/features/operations/labels';

type Schedule = {
  id: string; title: string; category: string; priority: string; unitIds: string[]; unitNumbers: string[]; location: string | null; assetId: string | null;
  intervalValue: number; intervalUnit: string; nextDueDate: string; leadDays: number; assignedTo: string | null; checklist: string[];
  notes: string | null; isActive: boolean; lastGeneratedFor: string | null; overdue: boolean;
};
type Upcoming = { scheduleId: string; title: string; category: string; date: string; overdue: boolean; targets: number; location: string | null };

const day = (value: string) => fd(value.slice(0, 10), true);
const every = (row: Pick<Schedule, 'intervalValue' | 'intervalUnit'>) => `Tiap ${row.intervalValue} ${INTERVAL_UNITS[row.intervalUnit] ?? row.intervalUnit}`;
const target = (row: Schedule) => row.location ?? (row.unitNumbers.length > 4 ? `${row.unitNumbers.slice(0, 4).join(', ')} +${row.unitNumbers.length - 4} unit` : row.unitNumbers.map((n) => `Unit ${n}`).join(', '));

/** Jadwal perawatan berkala: agenda 30 hari, daftar jadwal, dan form tambah/ubah. */
export function SchedulesTab() {
  const { can } = useAuth();
  const toast = useToast();
  const manage = can('maintenance.manage');
  const list = useResource<Schedule[]>('/maintenance-schedules');
  const upcoming = useResource<Upcoming[]>('/maintenance-schedules/upcoming?days=30');
  const [editing, setEditing] = useState<Schedule | 'new'>();
  const act = useWrite(({ id, action }: { id: string; action: 'generate' | 'on' | 'off' }) => action === 'generate'
    ? post<{ tickets: number; due: string }>(`/maintenance-schedules/${id}/generate`).then((res) => res.data)
    : api(`/maintenance-schedules/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive: action === 'on' }) }).then(() => null),
  (result) => toast(result ? `${result.tickets} tiket dibuat untuk jatuh tempo ${day(result.due)}` : 'Jadwal diperbarui'));
  const technicians = useResource<{ id: string; name: string }[]>('/maintenance-tickets/staff');
  const names = Object.fromEntries((technicians.data ?? []).map((u) => [u.id, u.name])) as Record<string, string>;

  return <div className="space-y-4">
    <Card title="Agenda 30 hari" subtitle="Tiket dibuat otomatis saat jatuh tempo, atau lebih awal sesuai pengaturan lead time tiap jadwal.">
      <QueryState pending={upcoming.isPending} error={upcoming.error}>
        {upcoming.data?.length ? <ul className="divide-y divide-line text-sm">{upcoming.data.map((row) => <li key={`${row.scheduleId}-${row.date}`} className="flex flex-wrap justify-between gap-2 py-2">
          <span><b className={row.overdue ? 'text-[var(--red)]' : ''}>{fd(row.date, true)}</b> · {row.title}</span>
          <span className="text-muted">{MAINTENANCE_CATEGORIES[row.category]} · {row.location ?? `${row.targets} unit`}</span>
        </li>)}</ul> : <Empty>Tidak ada perawatan terjadwal 30 hari ke depan.</Empty>}
      </QueryState>
    </Card>
    <Card title="Jadwal perawatan" actions={manage && <button className="btn p" onClick={() => setEditing('new')}>Tambah jadwal</button>}>
      <QueryState pending={list.isPending} error={list.error}>
        {act.error && <ErrorState error={act.error} />}
        <DataTable rows={list.data ?? []} empty="Belum ada jadwal. Contoh: servis AC tiap 3 bulan, inspeksi lift tiap bulan, fogging tiap 2 minggu." columns={[
          { label: 'Jadwal', render: (row) => <><b>{row.title}</b><p className="text-xs text-muted">{MAINTENANCE_CATEGORIES[row.category]} · {PRIORITIES[row.priority]}</p></> },
          { label: 'Target', render: (row) => <p className="max-w-xs text-sm">{target(row)}</p> },
          { label: 'Frekuensi', render: (row) => <>{every(row)}{row.leadDays > 0 && <p className="text-xs text-muted">tiket dibuat H-{row.leadDays}</p>}</> },
          { label: 'Berikutnya', render: (row) => <span className={row.overdue ? 'text-[var(--red)]' : ''}>{day(row.nextDueDate)}</span> },
          { label: 'Teknisi', render: (row) => row.assignedTo ? names[row.assignedTo] ?? '—' : <span className="text-muted">Siapa saja</span> },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => manage && <div className="flex flex-wrap gap-2">
            {row.isActive && <button className="btn s" disabled={act.isPending} title="Buat tiket untuk jatuh tempo berikutnya sekarang" onClick={() => act.mutate({ id: row.id, action: 'generate' })}>Buat tiket sekarang</button>}
            <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>
            <button className="btn s" disabled={act.isPending} onClick={() => act.mutate({ id: row.id, action: row.isActive ? 'off' : 'on' })}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div> },
        ]} />
      </QueryState>
    </Card>
    {editing && <ScheduleDialog schedule={editing === 'new' ? undefined : editing} technicians={technicians.data ?? []} onClose={() => setEditing(undefined)} />}
  </div>;
}

function ScheduleDialog({ schedule, technicians, onClose }: { schedule?: Schedule; technicians: { id: string; name: string }[]; onClose: () => void }) {
  const toast = useToast();
  const units = useResource<Unit[]>('/units');
  const { can } = useAuth();
  const [kind, setKind] = useState<'UNIT' | 'ASSET' | 'AREA'>(schedule?.assetId ? 'ASSET' : schedule?.location ? 'AREA' : 'UNIT');
  const assets = useResource<AssetOption[]>('/assets/options', can('asset.view'));
  const [picked, setPicked] = useState<string[]>(schedule?.unitIds ?? []);
  const [search, setSearch] = useState('');
  const shown = (units.data ?? []).filter((unit) => unit.number.toLowerCase().includes(search.trim().toLowerCase()));
  const save = useWrite((form: FormData) => {
    const input = {
      title: Text(form, 'title'), category: Text(form, 'category'), priority: Text(form, 'priority'),
      unitIds: kind === 'UNIT' ? picked : [], location: kind === 'AREA' ? Text(form, 'location') : '', assetId: kind === 'ASSET' ? Text(form, 'assetId') : null,
      intervalValue: NumberField(form, 'intervalValue'), intervalUnit: Text(form, 'intervalUnit'),
      // Jadwal yang sudah lewat tetap bisa diubah tanpa memaksa tanggal baru.
      nextDueDate: schedule && Text(form, 'nextDueDate') === schedule.nextDueDate.slice(0, 10) ? undefined : Text(form, 'nextDueDate'), leadDays: NumberField(form, 'leadDays'), assignedTo: Text(form, 'assignedTo') || null,
      checklist: Text(form, 'checklist').split('\n').map((line) => line.trim()).filter(Boolean), notes: Text(form, 'notes'),
    };
    return schedule ? api(`/maintenance-schedules/${schedule.id}`, { method: 'PATCH', body: JSON.stringify(input) }) : post('/maintenance-schedules', input);
  }, () => { toast(schedule ? 'Jadwal diperbarui' : 'Jadwal dibuat'); onClose(); });

  return <Modal wide open title={schedule ? `Ubah ${schedule.title}` : 'Jadwal perawatan baru'} onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action={schedule ? 'Simpan perubahan' : 'Buat jadwal'}>
      <label className="md:col-span-2">Nama pekerjaan<input name="title" required minLength={3} maxLength={120} defaultValue={schedule?.title} placeholder="Servis AC rutin" /></label>
      <label>Kategori<select name="category" defaultValue={schedule?.category ?? 'AC'}>{Object.entries(MAINTENANCE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Prioritas tiket<select name="priority" defaultValue={schedule?.priority ?? 'NORMAL'}>{Object.entries(PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Berulang tiap<input name="intervalValue" type="number" min={1} max={365} required defaultValue={schedule?.intervalValue ?? 3} /></label>
      <label>Satuan<select name="intervalUnit" defaultValue={schedule?.intervalUnit ?? 'MONTH'}>{Object.entries(INTERVAL_UNITS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>{schedule ? 'Jatuh tempo berikutnya' : 'Jatuh tempo pertama'}<input name="nextDueDate" type="date" required defaultValue={schedule?.nextDueDate.slice(0, 10)} /></label>
      <label>Buat tiket lebih awal (hari)<input name="leadDays" type="number" min={0} max={60} defaultValue={schedule?.leadDays ?? 0} /></label>
      <label>Teknisi<select name="assignedTo" defaultValue={schedule?.assignedTo ?? ''}><option value="">Siapa saja (semua teknisi diberi tahu)</option>
        {technicians.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
      <label>Target<select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
        <option value="UNIT">Unit (satu tiket per unit)</option>{(can('asset.view') || kind === 'ASSET') && <option value="ASSET">Aset terdaftar (satu tiket)</option>}<option value="AREA">Area bersama (satu tiket)</option></select></label>
      {kind === 'ASSET' ? <label className="md:col-span-2">Aset<select key={assets.data ? 'ready' : 'wait'} name="assetId" required defaultValue={schedule?.assetId ?? ''}><option value="">Pilih aset</option>
        {assets.data?.map((asset) => <option key={asset.id} value={asset.id}>{asset.name} · {asset.location}</option>)}</select></label>
        : kind === 'AREA' ? <label className="md:col-span-2">Area<input name="location" required minLength={2} maxLength={120} defaultValue={schedule?.location ?? ''} placeholder="Lobi, taman, saluran air" /></label>
        : <fieldset className="md:col-span-2">
          <legend className="mb-1 font-bold">Unit ({picked.length} dipilih)</legend>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <input className="max-w-xs" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nomor unit" aria-label="Cari nomor unit" />
            <button type="button" className="btn s" onClick={() => setPicked([...new Set([...picked, ...shown.map((unit) => unit.id)])])}>Pilih semua yang tampil</button>
            <button type="button" className="btn s" onClick={() => setPicked([])}>Kosongkan</button>
          </div>
          <div className="grid max-h-56 grid-cols-3 gap-1 overflow-y-auto rounded-panel border border-line p-2 md:grid-cols-6">
            {shown.map((unit) => <label key={unit.id} className="flex items-center gap-2 font-normal">
              <input type="checkbox" checked={picked.includes(unit.id)} onChange={(event) => setPicked(event.target.checked ? [...picked, unit.id] : picked.filter((id) => id !== unit.id))} />{unit.number}
            </label>)}
          </div>
        </fieldset>}
      <label className="md:col-span-2">Checklist (satu item per baris)<textarea name="checklist" rows={4} maxLength={6000} defaultValue={schedule?.checklist.join('\n')}
        placeholder={'Cuci filter\nCek tekanan freon\nBersihkan saluran air'} /></label>
      <label className="md:col-span-2">Catatan<input name="notes" maxLength={500} defaultValue={schedule?.notes ?? ''} placeholder="Opsional, mis. vendor PT Sejuk, hubungi 0812…" /></label>
    </Form>
  </Modal>;
}
