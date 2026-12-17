'use client';

import { Suspense, useState } from 'react';
import { Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Attachments } from '@/components/Attachments';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { DetailReports } from '@/features/reports/DetailReports';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import type { Unit } from '@/features/bookings/types';
import { MAINTENANCE_CATEGORIES, PRIORITIES, PRIORITY_COLORS, TICKET_COLORS, TICKET_STATUS } from '@/features/operations/labels';
import type { AssetOption } from '@/features/assets/types';
import { SchedulesTab } from './SchedulesTab';
import { TicketHistory } from './TicketHistory';

export type Ticket = {
  id: string; code: string | null; dueAt: string | null; onHoldReason: string | null; rejectionNote: string | null; unitId: string | null; unitNumber: string | null; location: string | null; category: string | null; description: string; priority: string; status: string;
  cost: number; createdAt: string; assignedTo: string | null; reportedBy: string; scheduleId: string | null; scheduleTitle: string | null; scheduledFor: string | null;
  overdue: boolean; checklist: { item: string; done: boolean }[];
};
const transitions: Record<string, [string, string][]> = {
  OPEN: [['ASSIGNED', 'Ambil tiket']], ASSIGNED: [['IN_PROGRESS', 'Mulai']],
  IN_PROGRESS: [['WAITING_PARTS', 'Tunggu suku cadang'], ['COMPLETED', 'Selesai dikerjakan']],
  WAITING_PARTS: [['IN_PROGRESS', 'Lanjutkan']], COMPLETED: [['VERIFIED', 'Verifikasi']], VERIFIED: [['CLOSED', 'Tutup tiket']],
};
const DONE = ['COMPLETED', 'VERIFIED', 'CLOSED'];
export const place = (row: { unitNumber?: string | null; location?: string | null }) => row.unitNumber ? `Unit ${row.unitNumber}` : row.location ?? '—';

const TABS = [['', 'Daftar perbaikan', ''], ['jadwal', 'Jadwal perawatan rutin', ''], ['laporan', 'Laporan', 'report.operational']] as const;

/** Menu Maintenance: tab Tiket, Jadwal preventive (?tab=jadwal), dan laporan perbaikan (?tab=laporan). */
export function MaintenancePage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  return <>
    <PageHeader title={pageTitle('/maintenance', tab)} subtitle="Perbaikan unit dan area bersama, serta perawatan berkala yang membuat tiket otomatis." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan maintenance">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/maintenance?tab=${value}` : '/maintenance', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'jadwal' ? <SchedulesTab /> : tab === 'laporan' ? <Suspense><DetailReports keys={['maintenance']} /></Suspense> : <TicketsTab />}
  </>;
}

function TicketsTab() {
  const { can } = useAuth();
  const toast = useToast();
  const units = useResource<Unit[]>('/units');
  const filters = useFilters({ status: 'OPEN,ASSIGNED,IN_PROGRESS,WAITING_PARTS,COMPLETED' }, 'category');
  const [source, setSource] = useState<'' | 'preventive' | 'corrective'>('');
  if (source) filters.params.set('source', source);
  const list = useList<Ticket>(`/maintenance-tickets?${filters.params}`);
  const users = (list.result.data?.meta?.users ?? {}) as Record<string, string>;
  const [creating, setCreating] = useState(false);
  const [target, setTarget] = useState<'UNIT' | 'ASSET' | 'AREA'>('UNIT');
  const assets = useResource<AssetOption[]>('/assets/options', can('asset.view'));
  const [openId, setOpenId] = useState<string>();
  const save = useWrite((form: FormData) => post('/maintenance-tickets', {
    unitId: Text(form, 'unitId') || undefined, assetId: Text(form, 'assetId') || undefined, location: Text(form, 'location') || undefined,
    category: Text(form, 'category'), description: Text(form, 'description'), priority: Text(form, 'priority'),
  }), () => { toast('Tiket dibuat'); setCreating(false); });
  const rows = list.result.data?.data ?? [];
  const selected = rows.find((row) => row.id === openId);

  return <div className="space-y-4">
    <Modal side open={creating} title="Tiket baru" description="Tiket masuk ke daftar dan bisa langsung ditugaskan ke teknisi." onClose={() => { if (!save.isPending) setCreating(false); }}>
      <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Buat tiket">
        <label>Lokasi<select value={target} onChange={(event) => setTarget(event.target.value as typeof target)}>
          <option value="UNIT">Unit</option>{can('asset.view') && <option value="ASSET">Aset terdaftar</option>}<option value="AREA">Area bersama</option></select></label>
        {target === 'ASSET' ? <label>Aset<select name="assetId" required><option value="">Pilih aset</option>{assets.data?.map((asset) => <option key={asset.id} value={asset.id}>{asset.name} · {asset.location}</option>)}</select></label>
          : target === 'AREA' ? <label>Area<input name="location" required minLength={2} maxLength={120} placeholder="Lobi, tangga darurat, taman" /></label>
          : <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>}
        <label>Kategori<select name="category" defaultValue="GENERAL">{Object.entries(MAINTENANCE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Prioritas<select name="priority" defaultValue="NORMAL">{Object.entries(PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="md:col-span-2">Masalah<textarea name="description" required minLength={3} maxLength={600} /></label>
      </Form>
    </Modal>
    <Card title="Daftar tiket" actions={<div className="flex flex-wrap gap-2" role="group" aria-label="Sumber tiket">
      {([['', 'Semua'], ['preventive', 'Perawatan rutin'], ['corrective', 'Perbaikan']] as const).map(([value, label]) =>
        <button key={value} className={`btn s${source === value ? ' p' : ''}`} aria-pressed={source === value} onClick={() => setSource(value)}>{label}</button>)}
      {can('maintenance.create') && <><span className="actions-sep" aria-hidden /><button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tiket baru</button></>}
    </div>}>
      <ListFilters filters={filters} search="Nomor, masalah, atau lokasi" periodLabel="Tanggal dibuat"
        status={[['OPEN,ASSIGNED,IN_PROGRESS,WAITING_PARTS,COMPLETED', 'Belum diverifikasi'], ...Object.entries(TICKET_STATUS)]}
        kind={{ label: 'Kategori', options: MAINTENANCE_CATEGORIES }} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={rows} empty="Tidak ada tiket" columns={[
          { label: 'Lokasi', render: (row) => <><b>{place(row)}</b><p className="text-xs text-muted">{row.code && `${row.code} · `}{MAINTENANCE_CATEGORIES[row.category ?? 'GENERAL']}</p></> },
          { label: 'Pekerjaan', render: (row) => <div className="max-w-sm">{row.description}
            {row.scheduleId && <p className="text-xs"><Chip color="--vio">Perawatan rutin</Chip> <span className={row.overdue ? 'text-[var(--red)]' : 'text-muted'}>
              jatuh tempo {fd(row.scheduledFor!.slice(0, 10), true)}{row.overdue && ' · terlambat'}</span></p>}
            {row.checklist.length > 0 && <p className="text-xs text-muted">Checklist {row.checklist.filter((item) => item.done).length}/{row.checklist.length}</p>}</div> },
          { label: 'Dibuat', render: (row) => new Date(row.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) },
          { label: 'Prioritas', render: (row) => <Chip color={PRIORITY_COLORS[row.priority] ?? '--gry'}>{PRIORITIES[row.priority] ?? row.priority}</Chip> },
          { label: 'Status', render: (row) => <><Chip color={TICKET_COLORS[row.status] ?? '--gry'}>{TICKET_STATUS[row.status] ?? row.status}</Chip>
            {row.assignedTo && users[row.assignedTo] && <p className="text-xs text-muted">{users[row.assignedTo]}</p>}</> },
          { label: 'Biaya', render: (row) => rp(row.cost) },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Detail</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    {selected && <TicketDialog ticket={selected} users={users} onClose={() => setOpenId(undefined)} />}
  </div>;
}

/** Detail tiket: status, penugasan, checklist, foto sebelum/sesudah, dan biaya. */
function TicketDialog({ ticket, users, onClose }: { ticket: Ticket; users: Record<string, string>; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const manage = can('maintenance.manage');
  const staff = useResource<{ id: string; name: string }[]>('/maintenance-tickets/staff', manage && ['OPEN', 'ASSIGNED'].includes(ticket.status));
  const transition = useWrite((input: { status: string; assignedTo?: string; note?: string }) => post(`/maintenance-tickets/${ticket.id}/transition`, input), () => { toast('Status tiket diperbarui'); setAssignee(''); setReturning(false); });
  const check = useWrite((input: { index: number; done: boolean }) => api(`/maintenance-tickets/${ticket.id}/checklist`, { method: 'PATCH', body: JSON.stringify(input) }));
  const cost = useWrite((form: FormData) => post(`/maintenance-tickets/${ticket.id}/costs`, { amount: NumberField(form, 'amount'), reason: Text(form, 'reason') }), () => toast('Biaya dicatat'));
  const [assignee, setAssignee] = useState('');
  const [returning, setReturning] = useState(false);
  const editable = manage && !DONE.includes(ticket.status);
  const unchecked = ticket.checklist.filter((item) => !item.done).length;

  return <Modal wide open title={`${place(ticket)} · ${MAINTENANCE_CATEGORIES[ticket.category ?? 'GENERAL']}`} description={ticket.code ?? undefined} onClose={onClose}>
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Chip color={TICKET_COLORS[ticket.status] ?? '--gry'}>{TICKET_STATUS[ticket.status]}</Chip>
        <Chip color={PRIORITY_COLORS[ticket.priority] ?? '--gry'}>{PRIORITIES[ticket.priority]}</Chip>
        {ticket.scheduleId && <Chip color="--vio">Perawatan rutin · {ticket.scheduleTitle}</Chip>}
        {ticket.overdue && <Chip color="--red">Lewat jatuh tempo</Chip>}
      </div>
      <p>{ticket.description}</p>
      <p className="text-sm text-muted">Dilapor {users[ticket.reportedBy] ?? '—'} · {new Date(ticket.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
        {ticket.assignedTo && ` · teknisi ${users[ticket.assignedTo] ?? '—'}`}{ticket.scheduledFor && ` · jatuh tempo ${fd(ticket.scheduledFor.slice(0, 10), true)}`}{ticket.dueAt && !ticket.scheduledFor && ` · batas ${new Date(ticket.dueAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`} · biaya {rp(ticket.cost)}</p>
      {ticket.onHoldReason && <p className="note">Ditunda teknisi: {ticket.onHoldReason}</p>}
      {ticket.rejectionNote && <p className="note">Dikembalikan ke teknisi: {ticket.rejectionNote}</p>}

      {(transition.error || check.error) && <ErrorState error={transition.error ?? check.error} />}
      {manage && <div className="flex flex-wrap items-end gap-2">
        {ticket.status === 'OPEN' && <label className="min-w-56">Tugaskan ke<select value={assignee} onChange={(event) => setAssignee(event.target.value)}>
          <option value="">Saya sendiri</option>{staff.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
        {transitions[ticket.status]?.map(([status, label]) => <button key={status} className={status === 'COMPLETED' || status === 'ASSIGNED' ? 'btn p' : 'btn'}
          disabled={transition.isPending || (status === 'COMPLETED' && unchecked > 0)} title={status === 'COMPLETED' && unchecked > 0 ? 'Centang semua checklist dulu' : undefined}
          onClick={() => transition.mutate({ status, assignedTo: status === 'ASSIGNED' && assignee ? assignee : undefined })}>
          {status === 'ASSIGNED' && assignee ? 'Tugaskan' : label}</button>)}
        {ticket.status === 'ASSIGNED' && <>
          <label className="min-w-56">Alihkan ke<select value={assignee} onChange={(event) => setAssignee(event.target.value)}>
            <option value="">Pilih teknisi</option>{staff.data?.filter((u) => u.id !== ticket.assignedTo).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <button className="btn" disabled={transition.isPending || !assignee} onClick={() => transition.mutate({ status: 'ASSIGNED', assignedTo: assignee })}>Alihkan</button>
        </>}
        {ticket.status === 'COMPLETED' && !returning && <button className="btn" onClick={() => setReturning(true)}>Kembalikan ke teknisi</button>}
      </div>}
      {returning && ticket.status === 'COMPLETED' && <Form onSubmit={(form) => transition.mutate({ status: 'IN_PROGRESS', note: Text(form, 'note') })} pending={transition.isPending} error={null} action="Kembalikan">
        <label className="md:col-span-2">Apa yang masih kurang?<input name="note" required minLength={3} maxLength={600} /></label>
      </Form>}

      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <h3 className="mb-2 font-bold">Checklist</h3>
          {ticket.checklist.length === 0 ? <p className="text-sm text-muted">Tidak ada checklist untuk tiket ini.</p>
            : <ul className="space-y-2">{ticket.checklist.map((row, index) => <li key={index}>
              <label className="flex items-center gap-2 font-normal">
                <input type="checkbox" checked={row.done} disabled={!editable || check.isPending} onChange={(event) => check.mutate({ index, done: event.target.checked })} />
                <span className={row.done ? 'line-through text-muted' : ''}>{row.item}</span>
              </label>
            </li>)}</ul>}
          {editable && unchecked > 0 && <p className="mt-2 text-xs text-muted">{unchecked} item belum dicentang. Tiket bisa ditandai selesai setelah semua dicentang.</p>}
          {editable && <div className="mt-5">
            <h3 className="mb-2 font-bold">Tambah biaya</h3>
            <Form onSubmit={(form) => cost.mutate(form)} pending={cost.isPending} error={cost.error} action="Simpan biaya">
              <label>Jumlah (Rp)<input name="amount" required type="number" min={1} /></label>
              <label>Keterangan<input name="reason" required minLength={3} maxLength={300} placeholder="Suku cadang, jasa vendor" /></label>
            </Form>
          </div>}
        </section>
        <section>
          <Attachments ownerType="MAINTENANCE_TICKET" ownerId={ticket.id} readOnly={ticket.status === 'CLOSED'} addOnly={ticket.status === 'VERIFIED'} />
          <div className="mt-5"><TicketHistory ticketId={ticket.id} /></div>
        </section>
      </div>
    </div>
  </Modal>;
}
