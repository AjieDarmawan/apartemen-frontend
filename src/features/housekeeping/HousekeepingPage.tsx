'use client';

import { useState } from 'react';
import { AlarmClock, BedDouble, ClipboardCheck, Plus, Sparkles, UserX } from 'lucide-react';
import { Card, Chip, ErrorState, Kpi, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Unit } from '@/features/bookings/types';

type Task = {
  id: string; code: string; type: string; status: string; priority: string; unitId: string | null; unitNumber: string | null; location: string | null;
  dueAt: string; assignedTo: string | null; reworkCount: number; late: boolean; notes: string | null;
};
type Detail = Task & {
  checklist: { item: string; done: boolean }[]; startedAt: string | null; doneAt: string | null; inspectedAt: string | null; createdAt: string;
  booking: { code: string; status: string; arrivalAt: string | null } | null; complaint: { id: string; code: string; status: string } | null;
  updates: { id: string; type: string; message: string; actorId: string | null; createdAt: string }[]; users: Record<string, string>;
};
type BoardUnit = {
  id: string; number: string; operationalStatus: string; occupied: boolean;
  task: { id: string; code: string; type: string; status: string; priority: string; dueAt: string; assignee: string | null } | null;
  arrival: { code: string; at: string; today: boolean } | null;
};
type Board = {
  summary: { dirty: number; working: number; unassigned: number; awaitingInspection: number; arrivalsToday: number; arrivalsNotReady: number; late: number };
  units: BoardUnit[];
};
type Cleaner = { id: string; name: string; load: number; onShift: boolean; usesShifts: boolean };

export const TASK_TYPES: Record<string, string> = {
  TURNOVER: 'Bersihkan setelah check-out', ARRIVAL_PREP: 'Siapkan kamar tamu datang', STAYOVER: 'Bersihkan kamar berpenghuni',
  DEEP_CLEAN: 'Pembersihan menyeluruh', COMPLAINT: 'Komplain kebersihan', AREA: 'Bersihkan area',
};
const STATUS: Record<string, string> = {
  OPEN: 'Belum ada petugas', ASSIGNED: 'Ditugaskan', IN_PROGRESS: 'Dikerjakan', DONE: 'Menunggu dicek', INSPECTED: 'Selesai', CANCELLED: 'Dibatalkan',
};
const STATUS_COLOR: Record<string, string> = { OPEN: '--red', ASSIGNED: '--blu', IN_PROGRESS: '--amb', DONE: '--vio', INSPECTED: '--grn', CANCELLED: '--gry' };
const PRIORITY: Record<string, [string, string]> = { NORMAL: ['Normal', '--gry'], HIGH: ['Tinggi', '--amb'], URGENT: ['Mendesak', '--red'] };
const UNIT_STATUS: Record<string, [string, string]> = { READY: ['Siap', '--grn'], CLEANING: ['Kotor', '--red'], MAINTENANCE: ['Diperbaiki', '--amb'] };
const UPDATE_LABEL: Record<string, string> = {
  CREATED: 'Dibuat', ASSIGNED: 'Penugasan', STARTED: 'Mulai', DONE: 'Selesai dikerjakan', REWORK: 'Dikerjakan ulang', INSPECTED: 'Dicek',
  CANCELLED: 'Dibatalkan', LATE: 'Terlambat', NOTE: 'Catatan',
};
const QUICK = [['', 'Aktif'], ['DONE', 'Menunggu dicek'], ['INSPECTED', 'Selesai'], ['CANCELLED', 'Dibatalkan']] as const;

const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const time = (stamp: string) => new Date(stamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const placeOf = (task: { unitNumber: string | null; location: string | null }) => (task.unitNumber ? `Unit ${task.unitNumber}` : task.location ?? '—');

export function HousekeepingPage() {
  const { can } = useAuth();
  const lead = can('housekeeping.manage');
  const board = useResource<Board>('/housekeeping/board', lead);
  const [quick, setQuick] = useState<string>('');
  const [mine, setMine] = useState(!lead);
  const params = new URLSearchParams();
  if (quick) params.set('status', quick);
  if (mine) params.set('mine', '1');
  const list = useList<Task>(`/housekeeping/tasks?${params}`);
  const users = (list.result.data?.meta?.users ?? {}) as Record<string, string>;
  const [openId, setOpenId] = useState<string>();
  const [creating, setCreating] = useState(false);
  const summary = board.data?.summary;

  return <>
    <PageHeader title="Housekeeping" subtitle="Kesiapan kamar untuk tamu, tugas kebersihan petugas, dan hasil pengecekan."
      actions={lead && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Buat tugas</button>} />
    {summary && <div className="mb-4"><div className="kpis report-kpis">
      <Kpi label="Tamu datang hari ini" value={summary.arrivalsToday} sub={summary.arrivalsNotReady ? `${summary.arrivalsNotReady} kamar belum siap` : 'semua kamar siap'} color={summary.arrivalsNotReady ? '--red' : '--grn'} icon={BedDouble} />
      <Kpi label="Kamar kotor" value={summary.dirty} sub={`${summary.working} sedang dikerjakan`} color="--amb" icon={Sparkles} />
      <Kpi label="Belum ada petugas" value={summary.unassigned} sub="perlu ditugaskan" color={summary.unassigned ? '--red' : '--grn'} icon={UserX} />
      <Kpi label="Menunggu dicek" value={summary.awaitingInspection} sub="cek lalu tandai siap" color="--vio" icon={ClipboardCheck} />
      <Kpi label="Lewat batas waktu" value={summary.late} sub="belum selesai" color={summary.late ? '--red' : '--grn'} icon={AlarmClock} />
    </div></div>}
    <div className="space-y-4">
      {lead && <Card title="Papan kamar" subtitle="Klik kamar yang punya tugas untuk melihat atau menindaklanjutinya.">
        <QueryState pending={board.isPending} error={board.error}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2">
            {board.data?.units.map((unit) => {
              const [label, color] = UNIT_STATUS[unit.operationalStatus] ?? [unit.operationalStatus, '--gry'];
              const body = <>
                <div className="flex items-center justify-between gap-2"><b>{unit.number}</b><Chip color={color}>{label}</Chip></div>
                <p className="text-xs text-muted">{unit.occupied ? 'Berpenghuni' : 'Kosong'}</p>
                {unit.arrival && <p className={`text-xs ${unit.arrival.today ? 'font-bold text-[var(--blu)]' : ''}`}>Tamu {unit.arrival.today ? 'hari ini' : 'besok'} {time(unit.arrival.at)}</p>}
                {unit.task && <p className="text-xs">{STATUS[unit.task.status]}{unit.task.assignee ? ` · ${unit.task.assignee}` : ''}<br /><span className="text-muted">sebelum {when(unit.task.dueAt)}</span></p>}
              </>;
              return unit.task
                ? <button key={unit.id} type="button" className="rounded-lg border border-line p-2 text-left hover:border-[var(--acc)]" onClick={() => setOpenId(unit.task!.id)}>{body}</button>
                : <div key={unit.id} className="rounded-lg border border-line p-2">{body}</div>;
            })}
          </div>
        </QueryState>
      </Card>}
      <Card title={lead ? 'Tugas kebersihan' : 'Tugas saya'} actions={<div className="flex flex-wrap gap-2" role="group" aria-label="Saring cepat">
        {QUICK.map(([value, label]) => <button key={value} className={`btn s${quick === value ? ' p' : ''}`} aria-pressed={quick === value} onClick={() => setQuick(value)}>{label}</button>)}
        {lead && <button className={`btn s${mine ? ' p' : ''}`} aria-pressed={mine} onClick={() => setMine(!mine)}>Tugas saya</button>}
      </div>}>
        <QueryState pending={list.result.isPending} error={list.result.error}>
          <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada tugas" columns={[
            { label: 'Tugas', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{TASK_TYPES[row.type] ?? row.type}</p></> },
            { label: 'Tempat', render: (row) => placeOf(row) },
            { label: 'Prioritas', render: (row) => { const [label, color] = PRIORITY[row.priority] ?? [row.priority, '--gry']; return <Chip color={color}>{label}</Chip>; } },
            { label: 'Status', render: (row) => <><Chip color={STATUS_COLOR[row.status] ?? '--gry'}>{STATUS[row.status] ?? row.status}</Chip>
              {row.assignedTo && <p className="text-xs text-muted">{users[row.assignedTo] ?? '—'}</p>}{row.reworkCount > 0 && <p className="text-xs text-muted">Dikerjakan ulang {row.reworkCount}×</p>}</> },
            { label: 'Batas waktu', render: (row) => <>{when(row.dueAt)}{row.late && <p><Chip color="--red">Lewat batas</Chip></p>}</> },
            { label: 'Aksi', render: (row) => <button className={`btn s${['INSPECTED', 'CANCELLED'].includes(row.status) ? '' : ' p'}`} onClick={() => setOpenId(row.id)}>Buka</button> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    {creating && <CreateTask onClose={() => setCreating(false)} />}
    {openId && <TaskDialog id={openId} onClose={() => setOpenId(undefined)} />}
  </>;
}

function CreateTask({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const units = useResource<Unit[]>('/units');
  const staff = useResource<Cleaner[]>('/housekeeping/staff');
  const [where, setWhere] = useState<'unit' | 'area'>('unit');
  const save = useWrite((form: FormData) => post<Task>('/housekeeping/tasks', {
    type: Text(form, 'type'), unitId: where === 'unit' ? Text(form, 'unitId') : undefined, location: where === 'area' ? Text(form, 'location') : undefined,
    priority: Text(form, 'priority'), dueAt: Text(form, 'dueAt') ? new Date(Text(form, 'dueAt')).toISOString() : undefined,
    assignedTo: Text(form, 'assignedTo') || undefined, notes: Text(form, 'notes') || undefined,
  }), ({ data }) => { toast(`Tugas ${data.code} dibuat`); onClose(); });
  return <Modal side open title="Buat tugas kebersihan" description="Tanpa petugas dipilih, tugas dibagi otomatis ke petugas yang sedang shift." onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Buat tugas">
      <label>Jenis<select name="type" defaultValue={where === 'unit' ? 'DEEP_CLEAN' : 'AREA'} key={where}>
        {(where === 'unit' ? ['DEEP_CLEAN', 'STAYOVER', 'TURNOVER'] : ['AREA']).map((value) => <option key={value} value={value}>{TASK_TYPES[value]}</option>)}
      </select></label>
      <label>Tempat<select value={where} onChange={(event) => setWhere(event.target.value as 'unit' | 'area')}><option value="unit">Unit</option><option value="area">Area bersama</option></select></label>
      {where === 'unit'
        ? <label>Unit<select name="unitId" required>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
        : <label>Lokasi<input name="location" required minLength={2} maxLength={120} placeholder="mis. Lobi lantai 1" /></label>}
      <label>Prioritas<select name="priority" defaultValue="NORMAL">{Object.entries(PRIORITY).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Selesai sebelum<input name="dueAt" type="datetime-local" /></label>
      <label>Petugas<select name="assignedTo" defaultValue=""><option value="">Bagi otomatis</option>
        {staff.data?.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.load} tugas{user.usesShifts ? (user.onShift ? ', sedang shift' : ', tidak shift') : ''}</option>)}</select></label>
      <label className="md:col-span-2">Catatan<textarea name="notes" maxLength={500} placeholder="Opsional, mis. fokus kamar mandi" /></label>
    </Form>
  </Modal>;
}

function TaskDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { can, user } = useAuth();
  const lead = can('housekeeping.manage');
  const toast = useToast();
  const query = useResource<Detail>(`/housekeeping/tasks/${id}`);
  const task = query.data;
  const staff = useResource<Cleaner[]>('/housekeeping/staff', lead);
  const [mode, setMode] = useState<'' | 'assign' | 'reject' | 'cancel'>('');
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const act = useWrite(({ path, body }: { path: string; body?: Record<string, unknown> }) => post(`/housekeeping/tasks/${id}/${path}`, body ?? {}), () => { toast('Tersimpan'); setMode(''); });
  const run = (path: string, body?: Record<string, unknown>) => { act.reset(); act.mutate({ path, body }); };
  const choose = (next: typeof mode) => { act.reset(); setMode(next); };
  const mineToDo = task && task.assignedTo === user?.id && ['ASSIGNED', 'IN_PROGRESS'].includes(task.status);
  const items = task?.checklist.map((row, index) => checked[index] ?? row.done) ?? [];
  const open = task && ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'DONE'].includes(task.status);

  return <Modal wide open title={task ? `${task.code} · ${placeOf(task)}` : 'Tugas kebersihan'} onClose={() => { if (!act.isPending) onClose(); }}>
    <QueryState pending={query.isPending} error={query.error}>
      {task && <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip color={STATUS_COLOR[task.status] ?? '--gry'}>{STATUS[task.status]}</Chip>
          <Chip color={(PRIORITY[task.priority] ?? ['', '--gry'])[1]}>{(PRIORITY[task.priority] ?? [task.priority])[0]}</Chip>
          {task.late && <Chip color="--red">Lewat batas waktu</Chip>}
          {task.reworkCount > 0 && <Chip color="--amb">Dikerjakan ulang {task.reworkCount}×</Chip>}
        </div>
        <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted">Jenis</dt><dd className="m-0">{TASK_TYPES[task.type]}</dd>
          <dt className="text-muted">Selesai sebelum</dt><dd className="m-0">{when(task.dueAt)}</dd>
          {task.booking && <><dt className="text-muted">Tamu</dt><dd className="m-0">{task.booking.code}{task.booking.arrivalAt && ` · check-in ${when(task.booking.arrivalAt)}`}</dd></>}
          {task.complaint && <><dt className="text-muted">Komplain</dt><dd className="m-0">{task.complaint.code}</dd></>}
          <dt className="text-muted">Petugas</dt><dd className="m-0">{task.assignedTo ? task.users[task.assignedTo] ?? '—' : 'Belum ada'}</dd>
          {task.notes && <><dt className="text-muted">Catatan</dt><dd className="m-0">{task.notes}</dd></>}
        </dl>

        <section>
          <h3 className="mb-2 font-bold">Checklist</h3>
          <ul className="space-y-1 text-sm">{task.checklist.map((row, index) => <li key={row.item}>
            <label className="flex items-center gap-2"><input type="checkbox" disabled={!mineToDo} checked={items[index] ?? false}
              onChange={(event) => setChecked({ ...checked, [index]: event.target.checked })} />{row.item}</label>
          </li>)}</ul>
        </section>

        {act.error && <ErrorState error={act.error} />}
        <div className="flex flex-wrap gap-2">
          {mineToDo && task.status === 'ASSIGNED' && <button className="btn" disabled={act.isPending} onClick={() => run('start')}>Mulai kerjakan</button>}
          {mineToDo && <button className="btn p" disabled={act.isPending || items.some((done) => !done)} onClick={() => run('done', { checklist: items })}>Selesai</button>}
          {lead && task.status === 'DONE' && <button className="btn p" disabled={act.isPending} onClick={() => run('inspect', { passed: true })}>Lolos cek, kamar siap</button>}
          {lead && task.status === 'DONE' && <button className="btn" onClick={() => choose('reject')}>Belum lolos</button>}
          {lead && open && task.status !== 'DONE' && <button className="btn" onClick={() => choose('assign')}>{task.assignedTo ? 'Alihkan' : 'Tugaskan'}</button>}
          {lead && open && <button className="btn" onClick={() => choose('cancel')}>Batalkan</button>}
        </div>

        {mode === 'assign' && <Form pending={act.isPending} error={null} action="Tugaskan" onSubmit={(form) => run('assign', { userId: Text(form, 'userId') })}>
          <label>Petugas<select name="userId" required>{staff.data?.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.load} tugas{row.usesShifts ? (row.onShift ? ', sedang shift' : ', tidak shift') : ''}</option>)}
            {user && <option value={user.id}>Saya sendiri</option>}</select></label>
        </Form>}
        {mode === 'reject' && <Form pending={act.isPending} error={null} action="Kembalikan ke petugas" onSubmit={(form) => run('inspect', { passed: false, note: Text(form, 'note') })}>
          <label className="md:col-span-2">Yang harus diperbaiki<input name="note" required minLength={3} maxLength={500} placeholder="mis. Handuk belum diganti" /></label>
        </Form>}
        {mode === 'cancel' && <Form pending={act.isPending} error={null} action="Batalkan tugas" onSubmit={(form) => run('cancel', { reason: Text(form, 'reason') })}>
          <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label>
        </Form>}

        <section>
          <h3 className="mb-2 font-bold">Riwayat</h3>
          <ol className="space-y-3 border-l border-line pl-4 text-sm">
            {task.updates.map((row) => <li key={row.id}>
              <p><b>{UPDATE_LABEL[row.type] ?? row.type}</b> · <span className="text-muted">{when(row.createdAt)} · {row.actorId ? task.users[row.actorId] ?? '—' : 'Sistem'}</span></p>
              <p className={row.type === 'LATE' || row.type === 'REWORK' ? 'text-[var(--red)]' : ''}>{row.message}</p>
            </li>)}
          </ol>
        </section>
      </div>}
    </QueryState>
  </Modal>;
}
