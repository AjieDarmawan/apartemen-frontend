'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Empty, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePropertyPicker } from '@/features/building/usePropertyPicker';
import { clock, SLOT_COLORS, SLOT_STATUS, when } from './labels';

type Schedule = {
  id: string; propertyId: string; name: string; times: string[]; days: number[]; toleranceMinutes: number; assignedTo: string | null; assignedToName: string | null;
  isActive: boolean; nextDueAt: string | null;
};
export type Slot = { id: string; name: string; dueAt: string; deadlineAt: string; status: string; guard: string | null; roundId: string | null; scanned: number; checkpointTotal: number };

const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const dayText = (days: number[]) => days.length === 7 ? 'Setiap hari' : days.map((day) => DAYS[day - 1]).join(', ');

/** Jadwal patroli: agenda 24 jam (terlaksana / terlewat / berikutnya) dan pengaturan jam wajib patroli. */
export function PatrolSchedulesTab({ onOpenRound }: { onOpenRound: (id: string) => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const manage = can('security.manage');
  const picker = usePropertyPicker();
  const filter = `propertyId=${picker.propertyId}`;
  const agenda = useResource<Slot[]>(`/patrol/agenda?${filter}`, !!picker.propertyId);
  const list = useResource<Schedule[]>(`/patrol/schedules?${filter}`, !!picker.propertyId);
  const [editing, setEditing] = useState<Schedule | 'new'>();
  const toggle = useWrite((row: Schedule) => patch(`/patrol/schedules/${row.id}`, { isActive: !row.isActive }), () => toast('Jadwal diperbarui'));

  return <div className="space-y-4">
    {(picker.properties.data?.length ?? 0) > 1 && picker.select}
    <Card title="Agenda patroli" subtitle="24 jam terakhir dan 24 jam ke depan">
      <QueryState pending={agenda.isPending && !!picker.propertyId} error={agenda.error}>
        {agenda.data?.length ? <ul className="divide-y divide-line text-sm">{agenda.data.map((slot) => <li key={slot.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <b className="w-40 shrink-0">{when(slot.dueAt)}</b>
          <Chip color={SLOT_COLORS[slot.status]}>{SLOT_STATUS[slot.status]}</Chip>
          <span className="min-w-0 grow basis-full sm:basis-0">{slot.name}{slot.guard && <span className="text-muted"> · {slot.guard}, {slot.scanned} dari {slot.checkpointTotal} titik</span>}
            {slot.status === 'PENDING' && <span className="text-muted"> · paling lambat {clock(slot.deadlineAt)}</span>}</span>
          {slot.roundId && <button className="btn s" onClick={() => onOpenRound(slot.roundId!)}>Lihat ronde</button>}
        </li>)}</ul> : <Empty>Belum ada jadwal patroli untuk 24 jam ini.</Empty>}
      </QueryState>
    </Card>
    <Card title="Jadwal patroli" actions={manage && <button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Tambah jadwal</button>}>
      <p className="note mb-3">Satpam diingatkan 15 menit sebelum jamnya. Kalau sampai batas toleransi belum ada ronde yang dimulai, jadwal tercatat terlewat dan kepala keamanan, SPV, serta admin diberi tahu.</p>
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={list.isPending && !!picker.propertyId} error={list.error}>
        <DataTable rows={list.data ?? []} empty="Belum ada jadwal patroli" columns={[
          { label: 'Jadwal', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{dayText(row.days)}</p></> },
          { label: 'Jam', render: (row) => <div className="flex max-w-xs flex-wrap gap-1">{row.times.map((time) => <Chip key={time} color="--blu">{time}</Chip>)}</div> },
          { label: 'Toleransi', render: (row) => `${row.toleranceMinutes} menit` },
          { label: 'Petugas', render: (row) => row.assignedToName ?? <span className="text-muted">Semua satpam</span> },
          { label: 'Berikutnya', render: (row) => row.nextDueAt ? when(row.nextDueAt) : '—' },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => manage && <div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div> },
        ]} />
      </QueryState>
    </Card>
    <Modal side open={!!editing} title={editing === 'new' ? 'Jadwal patroli baru' : 'Ubah jadwal patroli'} onClose={() => setEditing(undefined)}>
      {editing && <ScheduleForm schedule={editing === 'new' ? undefined : editing} propertyId={picker.propertyId} onDone={() => { toast('Jadwal patroli disimpan'); setEditing(undefined); }} />}
    </Modal>
  </div>;
}

function ScheduleForm({ schedule, propertyId, onDone }: { schedule?: Schedule; propertyId: string; onDone: () => void }) {
  const guards = useResource<{ id: string; name: string }[]>('/patrol/guards');
  const [times, setTimes] = useState(schedule?.times ?? ['22:00']);
  const [time, setTime] = useState('');
  const [days, setDays] = useState(schedule?.days ?? [1, 2, 3, 4, 5, 6, 7]);
  const add = () => { if (time) setTimes([...new Set([...times, time])].sort()); setTime(''); };
  const same = (a: unknown[], b: unknown[]) => a.join() === b.join();
  const save = useWrite((form: FormData) => {
    const input = { name: Text(form, 'name'), toleranceMinutes: NumberField(form, 'toleranceMinutes'), assignedTo: Text(form, 'assignedTo') || null };
    // Jam dan hari hanya dikirim bila berubah: mengirimnya memulai ulang jadwal dari sekarang.
    return schedule ? patch(`/patrol/schedules/${schedule.id}`, { ...input, times: same(times, schedule.times) ? undefined : times, days: same(days, schedule.days) ? undefined : days })
      : post('/patrol/schedules', { ...input, times, days, propertyId });
  }, onDone);
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? guards.error} action="Simpan jadwal" disabled={!times.length || !days.length || !propertyId}>
    <label className="md:col-span-2">Nama jadwal<input name="name" required minLength={2} maxLength={100} defaultValue={schedule?.name} placeholder="Patroli malam" /></label>
    <fieldset className="md:col-span-2">
      <legend className="mb-1 font-bold">Jam patroli</legend>
      <div className="mb-2 flex flex-wrap gap-2">{times.map((value) => <button key={value} type="button" className="btn s" aria-label={`Hapus jam ${value}`} onClick={() => setTimes(times.filter((row) => row !== value))}>{value} ✕</button>)}
        {!times.length && <span className="note">Tambahkan minimal satu jam.</span>}</div>
      <div className="flex items-center gap-2"><input type="time" value={time} aria-label="Jam baru" onChange={(event) => setTime(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} />
        <button type="button" className="btn" disabled={!time} onClick={add}>Tambah jam</button></div>
    </fieldset>
    <fieldset className="md:col-span-2">
      <legend className="mb-1 font-bold">Hari</legend>
      <div className="flex flex-wrap gap-2">{DAYS.map((label, index) => { const on = days.includes(index + 1); return <button key={label} type="button" aria-pressed={on} className={`btn s${on ? ' p' : ''}`}
        onClick={() => setDays(on ? days.filter((day) => day !== index + 1) : [...days, index + 1].sort())}>{label}</button>; })}</div>
    </fieldset>
    <label>Toleransi (menit)<input name="toleranceMinutes" type="number" required min={5} max={240} defaultValue={schedule?.toleranceMinutes ?? 30} /></label>
    <label>Petugas<select key={guards.data ? 'ready' : 'wait'} name="assignedTo" defaultValue={schedule?.assignedTo ?? ''}><option value="">Semua satpam</option>{guards.data?.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
  </Form>;
}
