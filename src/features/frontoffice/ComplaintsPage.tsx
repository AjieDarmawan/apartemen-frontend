'use client';

import { useState } from 'react';
import { AlarmClock, Inbox, Loader, Plus, Star, UserCheck } from 'lucide-react';
import { Attachments } from '@/components/Attachments';
import { Card, Chip, ErrorState, Kpi, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Unit } from '@/features/bookings/types';
import { PRIORITIES, TICKET_STATUS } from '@/features/operations/labels';
import { CHANNELS, COMPLAINT_CATEGORIES, COMPLAINT_COLORS, COMPLAINT_STATUS } from './labels';

type Complaint = {
  id: string; code: string; unitNumber: string | null; reporterName: string; channel: string; category: string; priority: string; title: string | null; location: string | null; description: string; closeReason: string | null;
  status: string; assignedTo: string | null; maintenanceTicketId: string | null; resolution: string | null; resolvedBy: string | null; resolvedAt: string | null;
  createdBy: string; createdAt: string; respondDueAt: string; resolveDueAt: string; respondedAt: string | null;
  escalationLevel: number; rating: number | null; feedback: string | null; reopenedCount: number; respondLate: boolean; resolveLate: boolean;
};
type Update = { id: string; type: string; message: string; actorId: string | null; createdAt: string };
type Detail = Complaint & { updates: Update[]; users: Record<string, string>; maintenanceTicket: { id: string; status: string } | null };
type Summary = { open: number; inProgress: number; overdue: number; mine: number; last30: { resolved: number; onTime: number; rating: number | null; ratings: number } };

const PRIORITY_COLORS: Record<string, string> = { LOW: '--gry', NORMAL: '--blu', HIGH: '--amb', URGENT: '--red' };
const UPDATE_LABEL: Record<string, string> = {
  CREATED: 'Dicatat', NOTE: 'Catatan', ASSIGNED: 'Penugasan', IN_PROGRESS: 'Ditangani', MAINTENANCE: 'Maintenance',
  ESCALATED: 'Eskalasi', RESOLVED: 'Diselesaikan', REOPENED: 'Dibuka ulang', RATED: 'Rating', CLOSED: 'Ditutup', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan',
};
/** Sudah tidak perlu ditangani lagi. */
const isDone = (status: string) => ['RESOLVED', 'CLOSED', 'REJECTED', 'CANCELLED'].includes(status);
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
/** Sisa waktu (atau keterlambatan) sampai target, dalam kata singkat. */
function untilText(target: string) {
  const minutes = Math.round((new Date(target).getTime() - Date.now()) / 60_000);
  const span = Math.abs(minutes);
  const text = span < 60 ? `${span} menit` : span < 48 * 60 ? `${Math.round(span / 60)} jam` : `${Math.round(span / 1440)} hari`;
  return minutes >= 0 ? `sisa ${text}` : `lewat ${text}`;
}

function SlaChip({ row }: { row: Complaint }) {
  if (row.status === 'REJECTED' || row.status === 'CANCELLED') return <span className="text-xs text-muted">—</span>;
  if (isDone(row.status)) return row.resolveLate ? <Chip color="--amb">Selesai terlambat</Chip> : <Chip color="--grn">Selesai tepat waktu</Chip>;
  if (row.resolveLate || (!row.respondedAt && row.respondLate)) return <Chip color="--red">Lewat batas waktu</Chip>;
  return <span className="text-xs text-muted">{row.respondedAt ? `Selesai ${untilText(row.resolveDueAt)}` : `Respons ${untilText(row.respondDueAt)}`}</span>;
}

/** Lead departemen hanya mencatat & menangani kategori departemennya (sama dengan aturan server). */
const DEPARTMENTS: [string, string[]][] = [['housekeeping.manage', ['CLEANLINESS']], ['security.manage', ['SECURITY', 'NOISE']]];
function useCategories() {
  const { can } = useAuth();
  if (can('complaint.manage')) return Object.entries(COMPLAINT_CATEGORIES);
  const allowed = DEPARTMENTS.filter(([permission]) => can(permission)).flatMap(([, categories]) => categories);
  return Object.entries(COMPLAINT_CATEGORIES).filter(([value]) => allowed.includes(value));
}

export function ComplaintsPage() {
  const toast = useToast();
  const categories = useCategories();
  const units = useResource<Unit[]>('/units');
  const summary = useResource<Summary>('/complaints/summary').data;
  const filters = useFilters({ status: 'OPEN,IN_PROGRESS' }, 'category');
  const [quick, setQuick] = useState<'' | 'overdue' | 'mine'>('');
  if (quick === 'overdue') filters.params.set('sla', 'overdue');
  if (quick === 'mine') filters.params.set('mine', '1');
  const list = useList<Complaint>(`/complaints?${filters.params}`);
  const users = (list.result.data?.meta?.users ?? {}) as Record<string, string>;
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const save = useWrite((form: FormData) => post<Complaint>('/complaints', {
    unitId: Text(form, 'unitId') || undefined, reporterName: Text(form, 'reporterName') || undefined, channel: Text(form, 'channel'),
    category: Text(form, 'category'), priority: Text(form, 'priority'), description: Text(form, 'description'),
  }), ({ data }) => { toast(`Komplain ${data.code} dicatat`); setCreating(false); });

  return <>
    <PageHeader title="Komplain" subtitle="Catat keluhan penghuni atau tamu, tangani sesuai target waktu, dan tutup dengan penyelesaiannya."
      actions={<button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Catat komplain</button>} />
    {summary && <div className="mb-4"><div className="kpis report-kpis">
      <Kpi label="Baru" value={summary.open} sub="belum ditangani" color="--red" icon={Inbox} />
      <Kpi label="Ditangani" value={summary.inProgress} sub={`${summary.mine} tugas saya`} color="--blu" icon={Loader} />
      <Kpi label="Lewat batas waktu" value={summary.overdue} sub="belum selesai" color={summary.overdue ? '--red' : '--grn'} icon={AlarmClock} />
      <Kpi label="Selesai, 30 hari terakhir" value={summary.last30.resolved} sub={`${summary.last30.onTime} tepat waktu`} color="--grn" icon={UserCheck} />
      <Kpi label="Kepuasan" value={summary.last30.rating ? `${summary.last30.rating.toFixed(1)} / 5` : '—'} sub={`${summary.last30.ratings} penilaian, 30 hari terakhir`} color="--amb" icon={Star} />
    </div></div>}
    <div className="space-y-4">
      <Modal side open={creating} title="Catat komplain" description="Komplain baru masuk ke daftar dengan status Baru." onClose={() => { if (!save.isPending) setCreating(false); }}>
        <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Simpan komplain">
          <label>Unit<select name="unitId"><option value="">Area umum / tanpa unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
          <label>Nama pelapor<input name="reporterName" maxLength={120} placeholder="Kosongkan bila pelapor penghuni unit" /></label>
          <label>Kategori<select name="category" required defaultValue={categories.some(([value]) => value === 'FACILITY') ? 'FACILITY' : categories[0]?.[0]}>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Prioritas<select name="priority" defaultValue="NORMAL">{Object.entries(PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Diterima lewat<select name="channel" defaultValue="WALK_IN">{Object.entries(CHANNELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="md:col-span-2">Keluhan<textarea name="description" required minLength={3} maxLength={1000} placeholder="Apa masalahnya, sejak kapan, di mana" /></label>
        </Form>
      </Modal>
      <Card title="Daftar komplain" actions={<div className="flex flex-wrap gap-2" role="group" aria-label="Saring cepat">
        {([['', 'Semua'], ['overdue', 'Lewat batas waktu'], ['mine', 'Tugas saya']] as const).map(([value, label]) =>
          <button key={value} className={`btn s${quick === value ? ' p' : ''}`} aria-pressed={quick === value} onClick={() => setQuick(value)}>{label}</button>)}
      </div>}>
        <ListFilters filters={filters} search="Nomor, pelapor, atau keluhan" periodLabel="Tanggal lapor"
          status={[['OPEN,IN_PROGRESS', 'Belum selesai'], ...Object.entries(COMPLAINT_STATUS)]} kind={{ label: 'Kategori', options: COMPLAINT_CATEGORIES }} />
        <QueryState pending={list.result.isPending} error={list.result.error}>
          <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada komplain" columns={[
            { label: 'Komplain', render: (row) => <><b>{row.code}</b>{row.escalationLevel > 0 && !isDone(row.status) && <span className="ml-2"><Chip color="--red">Eskalasi</Chip></span>}
              <p className="text-xs text-muted">{when(row.createdAt)} · {CHANNELS[row.channel] ?? row.channel}</p></> },
            { label: 'Pelapor', render: (row) => <>{row.reporterName}<p className="text-xs text-muted">{row.unitNumber ? `Unit ${row.unitNumber}` : 'Area umum'}</p></> },
            { label: 'Keluhan', render: (row) => <div className="max-w-sm"><p className="text-xs text-muted">{COMPLAINT_CATEGORIES[row.category] ?? row.category}</p>{row.title ? <><b>{row.title}</b><p className="text-xs">{row.description}</p></> : row.description}</div> },
            { label: 'Prioritas', render: (row) => <Chip color={PRIORITY_COLORS[row.priority] ?? '--gry'}>{PRIORITIES[row.priority] ?? row.priority}</Chip> },
            { label: 'Status', render: (row) => <><Chip color={COMPLAINT_COLORS[row.status] ?? '--gry'}>{COMPLAINT_STATUS[row.status] ?? row.status}</Chip>
              {row.assignedTo && users[row.assignedTo] && <p className="text-xs text-muted">{users[row.assignedTo]}</p>}</> },
            { label: 'Batas waktu', render: (row) => <><SlaChip row={row} />{row.rating && <p className="text-xs text-muted">Rating {row.rating}/5</p>}</> },
            { label: 'Aksi', render: (row) => <button className={`btn s${isDone(row.status) ? '' : ' p'}`} onClick={() => setOpenId(row.id)}>{isDone(row.status) ? 'Lihat' : 'Tindak lanjut'}</button> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    {openId && <ComplaintDialog id={openId} onClose={() => setOpenId(undefined)} />}
  </>;
}

/** Detail satu komplain: target SLA, riwayat, lampiran, dan semua tindak lanjutnya. */
function ComplaintDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { can, user } = useAuth();
  const toast = useToast();
  const query = useResource<Detail>(`/complaints/${id}`);
  const complaint = query.data;
  const staff = useResource<{ id: string; name: string }[]>(`/complaints/staff?category=${complaint?.category}`, !!complaint);
  const [mode, setMode] = useState<'' | 'assign' | 'note' | 'resolve' | 'reject' | 'reopen' | 'rate'>('');
  const act = useWrite(({ path, body }: { path: string; body?: Record<string, unknown> }) => post(`/complaints/${id}/${path}`, body ?? {}), () => {
    toast(mode === 'resolve' ? 'Komplain diselesaikan' : mode === 'reject' ? 'Komplain ditolak' : mode === 'reopen' ? 'Komplain dibuka ulang' : 'Tersimpan');
    setMode('');
  });
  const run = (path: string, body?: Record<string, unknown>) => { act.reset(); act.mutate({ path, body }); };
  const open = complaint && !isDone(complaint.status);
  const choose = (next: typeof mode) => { act.reset(); setMode(next); };

  return <Modal wide open title={complaint ? `${complaint.code} · ${complaint.reporterName}` : 'Komplain'} onClose={() => { if (!act.isPending) onClose(); }}>
    <QueryState pending={query.isPending} error={query.error}>
      {complaint && <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip color={COMPLAINT_COLORS[complaint.status] ?? '--gry'}>{COMPLAINT_STATUS[complaint.status]}</Chip>
          <Chip color={PRIORITY_COLORS[complaint.priority] ?? '--gry'}>{PRIORITIES[complaint.priority]}</Chip>
          {!['REJECTED', 'CANCELLED'].includes(complaint.status) && <SlaChip row={complaint} />}
          {complaint.escalationLevel > 0 && open && <Chip color="--red">Eskalasi {complaint.escalationLevel === 2 ? 'lewat target selesai' : 'lewat target respons'}</Chip>}
          {complaint.reopenedCount > 0 && <Chip color="--amb">Dibuka ulang {complaint.reopenedCount}×</Chip>}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">Unit</dt><dd className="m-0">{complaint.unitNumber ?? 'Area umum'}</dd>
            <dt className="text-muted">Kategori</dt><dd className="m-0">{COMPLAINT_CATEGORIES[complaint.category]} · {CHANNELS[complaint.channel]}</dd>
            {complaint.location && <><dt className="text-muted">Lokasi</dt><dd className="m-0">{complaint.location}</dd></>}
            <dt className="text-muted">Keluhan</dt><dd className="m-0">{complaint.title && <b>{complaint.title}<br /></b>}{complaint.description}</dd>
            {complaint.closeReason && <><dt className="text-muted">Alasan ditutup</dt><dd className="m-0">{complaint.closeReason}</dd></>}
            <dt className="text-muted">Petugas</dt><dd className="m-0">{complaint.assignedTo ? complaint.users[complaint.assignedTo] ?? '—' : 'Belum ada'}</dd>
            {complaint.maintenanceTicket && <><dt className="text-muted">Tiket maintenance</dt><dd className="m-0">{TICKET_STATUS[complaint.maintenanceTicket.status] ?? complaint.maintenanceTicket.status}</dd></>}
            {complaint.resolution && <><dt className="text-muted">Penyelesaian</dt><dd className="m-0">{complaint.resolution}</dd></>}
            {complaint.rating && <><dt className="text-muted">Kepuasan</dt><dd className="m-0">{'★'.repeat(complaint.rating)}{'☆'.repeat(5 - complaint.rating)}{complaint.feedback && ` · ${complaint.feedback}`}</dd></>}
          </dl>
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">Dicatat</dt><dd className="m-0">{when(complaint.createdAt)}</dd>
            <dt className="text-muted">Target respons</dt><dd className="m-0">{when(complaint.respondDueAt)}{complaint.respondedAt && ` · ditangani ${when(complaint.respondedAt)}`}</dd>
            <dt className="text-muted">Target selesai</dt><dd className="m-0">{when(complaint.resolveDueAt)}{complaint.resolvedAt && ` · selesai ${when(complaint.resolvedAt)}`}</dd>
          </dl>
        </div>

        {act.error && <ErrorState error={act.error} />}
        <div className="flex flex-wrap gap-2">
          {open && complaint.status === 'OPEN' && <button className="btn p" disabled={act.isPending} onClick={() => { setMode(''); run('progress'); }}>Saya tangani</button>}
          {open && <button className="btn" onClick={() => choose('assign')}>Tugaskan</button>}
          <button className="btn" onClick={() => choose('note')}>Tambah catatan</button>
          {open && complaint.unitNumber && !complaint.maintenanceTicketId && can('maintenance.create') && <button className="btn" disabled={act.isPending} onClick={() => { setMode(''); run('maintenance'); }}>Jadikan tiket maintenance</button>}
          {open && <button className="btn p" onClick={() => choose('resolve')}>Selesaikan</button>}
          {open && <button className="btn" onClick={() => choose('reject')}>Tolak</button>}
          {complaint.status === 'RESOLVED' && !complaint.rating && <button className="btn p" onClick={() => choose('rate')}>Catat kepuasan</button>}
          {complaint.status === 'RESOLVED' && <button className="btn" onClick={() => choose('reopen')}>Buka ulang</button>}
        </div>

        {mode === 'assign' && <Form pending={act.isPending} error={null} action="Tugaskan" onSubmit={(form) => run('progress', { assignedTo: Text(form, 'assignedTo'), note: Text(form, 'note') || undefined })}>
          <label>Petugas<select name="assignedTo" required defaultValue={complaint.assignedTo ?? user?.id}>{staff.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <label>Catatan<input name="note" maxLength={500} placeholder="Opsional, mis. tolong cek sore ini" /></label>
        </Form>}
        {mode === 'note' && <Form pending={act.isPending} error={null} action="Simpan catatan" onSubmit={(form) => run('notes', { message: Text(form, 'message') })}>
          <label className="md:col-span-2">Catatan tindak lanjut<textarea name="message" required minLength={2} maxLength={1000} placeholder="Sudah telepon pelapor, teknisi datang jam 3" /></label>
        </Form>}
        {mode === 'resolve' && <Form pending={act.isPending} error={null} action="Tandai selesai" onSubmit={(form) => run('resolve', { resolution: Text(form, 'resolution') })}>
          <label className="md:col-span-2">Penyelesaian<textarea name="resolution" required minLength={3} maxLength={1000} placeholder="Apa yang sudah dilakukan dan sudah dikonfirmasi ke pelapor" /></label>
        </Form>}
        {mode === 'reject' && <Form pending={act.isPending} error={null} action="Tolak komplain" onSubmit={(form) => run('reject', { reason: Text(form, 'reason') })}>
          <label className="md:col-span-2">Alasan ditolak<input name="reason" required minLength={3} maxLength={300} placeholder="Dibaca penghuni di aplikasi, mis. di luar area gedung" /></label>
        </Form>}
        {mode === 'rate' && <Form pending={act.isPending} error={null} action="Simpan rating" onSubmit={(form) => run('rating', { rating: Number(Text(form, 'rating')), feedback: Text(form, 'feedback') || undefined })}>
          <label>Kepuasan pelapor<select name="rating" required defaultValue="5">
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{'★'.repeat(value)} ({value})</option>)}
          </select></label>
          <label>Komentar pelapor<input name="feedback" maxLength={500} /></label>
        </Form>}
        {mode === 'reopen' && <Form pending={act.isPending} error={null} action="Buka ulang" onSubmit={(form) => run('reopen', { reason: Text(form, 'reason') })}>
          <label className="md:col-span-2">Alasan dibuka ulang<input name="reason" required minLength={3} maxLength={500} placeholder="Pelapor bilang masalahnya masih terjadi" /></label>
        </Form>}

        <div className="grid gap-4 md:grid-cols-2">
          <section>
            <h3 className="mb-2 font-bold">Riwayat</h3>
            <ol className="space-y-3 border-l border-line pl-4 text-sm">
              {complaint.updates.map((row) => <li key={row.id}>
                <p><b>{UPDATE_LABEL[row.type] ?? row.type}</b> · <span className="text-muted">{when(row.createdAt)} · {row.actorId ? complaint.users[row.actorId] ?? '—' : 'Sistem'}</span></p>
                <p className={row.type === 'ESCALATED' ? 'text-[var(--red)]' : ''}>{row.message}</p>
              </li>)}
            </ol>
          </section>
          <section><Attachments ownerType="COMPLAINT" ownerId={complaint.id} /></section>
        </div>
      </div>}
    </QueryState>
  </Modal>;
}
