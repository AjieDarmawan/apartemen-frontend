'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, Modal, PageHeader, cssVar, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import type { Unit } from '@/features/bookings/types';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { useReceiveMethods } from '@/features/finance/useStaffSettings';
import { FacilitiesTab, type Facility } from './FacilitiesTab';
import { OccupancyTab } from './OccupancyTab';
import { FACILITY_KINDS, hhmm, minutes, RESERVATION_COLORS, RESERVATION_STATUS } from './labels';

export type Reservation = {
  id: string; code: string; facilityId: string; facility?: { name: string; kind: string }; unitNumber: string | null; reserverName: string; phone: string | null;
  participants: number; purpose: string | null; date: string; startTime: string; endTime: string; status: string; fee: number;
  paidAt: string | null; paymentMethod: string | null; receiptNumber: string | null; refundedAt: string | null; refundMethod: string | null;
  entered: number; exited: number; enteredAt: string | null; exitedAt: string | null;
  decisionNote: string | null; cancelReason: string | null; createdByName?: string | null; decidedByName?: string | null; paidByName?: string | null; cancelledByName?: string | null;
};
type Block = { id: string; startTime: string; endTime: string };
type ScheduleRow = Facility & { reservations: (Reservation & Block)[]; closures: (Block & { reason: string })[] };
const TABS = [['', 'Jadwal harian', ''], ['isi', 'Keluar masuk', ''], ['reservasi', 'Reservasi', ''], ['data', 'Daftar fasilitas', 'facility.manage']] as const;

/** Menu Fasilitas: Jadwal harian, Keluar masuk (?tab=isi), Reservasi (?tab=reservasi), Data fasilitas (?tab=data). */
export function FacilitiesPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  return <>
    <PageHeader title={pageTitle('/fasilitas', tab)} subtitle="Reservasi kolam renang, gym, meeting room, ballroom, lapangan, dan fasilitas lain." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan fasilitas">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/fasilitas?tab=${value}` : '/fasilitas', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'data' ? <FacilitiesTab /> : tab === 'isi' ? <OccupancyTab /> : tab === 'reservasi' ? <ReservationsTab /> : <ScheduleTab />}
  </>;
}

/** Bagi blok yang bertumpuk ke beberapa lajur supaya semuanya terlihat. */
function lanes<T extends Block>(blocks: T[]) {
  const ends: number[] = [];
  return blocks.map((block) => {
    let lane = ends.findIndex((end) => end <= minutes(block.startTime));
    if (lane < 0) lane = ends.length;
    ends[lane] = minutes(block.endTime === '24:00' ? '24:00' : block.endTime);
    return { block, lane };
  });
}

function ScheduleTab() {
  const { user, can } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const [date, setDate] = useState(today);
  const schedule = useResource<ScheduleRow[]>(`/facility-schedule?date=${date}`);
  const [booking, setBooking] = useState<{ facility: Facility; startTime?: string }>();
  const [open, setOpen] = useState<Reservation>();
  const shift = (days: number) => { const next = new Date(`${date}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + days); setDate(next.toISOString().slice(0, 10)); };

  return <Card title={`Jadwal ${fd(date, true)}`} subtitle="Klik jam kosong untuk memesan, atau klik reservasi untuk melihat detailnya.">
    <div className="list-filters">
      <label>Tanggal<input type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} /></label>
      <div className="flex items-end gap-2">
        <button className="btn s" onClick={() => shift(-1)}>Sebelumnya</button>
        <button className="btn s" onClick={() => setDate(today)}>Hari ini</button>
        <button className="btn s" onClick={() => shift(1)}>Berikutnya</button>
      </div>
    </div>
    <QueryState pending={schedule.isPending} error={schedule.error}>
      {!schedule.data?.length && <p className="text-sm text-muted">Belum ada fasilitas aktif. {can('facility.manage') ? 'Tambahkan di tab Daftar fasilitas.' : ''}</p>}
      <div className="space-y-5">
        {schedule.data?.map((facility) => {
          const open = facility.openMinute;
          const span = facility.closeMinute - open;
          const pos = (time: string) => `${((minutes(time) - open) / span) * 100}%`;
          const width = (block: Block) => `${((minutes(block.endTime) - minutes(block.startTime)) / span) * 100}%`;
          const placed = lanes(facility.reservations);
          const height = Math.max(1, ...placed.map((row) => row.lane + 1));
          const slots = Array.from({ length: span / facility.slotMinutes }, (_, index) => hhmm(open + index * facility.slotMinutes));
          const hours = slots.filter((time) => minutes(time) % 60 === 0);
          return <section key={facility.id}>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-bold">{facility.name} <span className="text-xs font-normal text-muted">
                {FACILITY_KINDS[facility.kind]} · {facility.openTime}–{facility.closeTime} · {facility.mode === 'SHARED' ? `kapasitas ${facility.capacity} orang` : `maks. ${facility.capacity} orang`}
                {facility.pricePerHour > 0 ? ` · ${rp(facility.pricePerHour)}/jam` : ' · gratis'}{facility.requiresApproval && ' · perlu persetujuan'}
              </span></h3>
              {can('facility.book') && <button className="btn s p" onClick={() => setBooking({ facility })}>Pesan</button>}
            </div>
            <div className="relative overflow-hidden rounded-panel border border-line" style={{ height: `${height * 34 + 22}px` }}>
              {can('facility.book') && <div className="absolute inset-x-0 top-[22px] bottom-0 flex">
                {slots.map((time) => <button key={time} type="button" aria-label={`Pesan ${facility.name} jam ${time}`} title={`Pesan jam ${time}`}
                  className="h-full flex-1 border-l border-line first:border-l-0 hover:bg-[color-mix(in_srgb,var(--pri)_8%,transparent)]"
                  onClick={() => setBooking({ facility, startTime: time })} />)}
              </div>}
              {hours.map((time) => <span key={time} className="pointer-events-none absolute top-0.5 text-[10.5px] text-muted" style={{ left: `calc(${pos(time)} + 3px)` }}>{time}</span>)}
              {facility.closures.map((closure) => <div key={closure.id} title={`Ditutup: ${closure.reason}`}
                className="absolute bottom-0 top-[22px] flex items-center overflow-hidden px-2 text-xs"
                style={{ left: pos(closure.startTime), width: width(closure), background: 'repeating-linear-gradient(45deg, color-mix(in srgb,var(--red) 14%,transparent) 0 6px, transparent 6px 12px)' }}>
                <span className="truncate">Ditutup · {closure.reason}</span>
              </div>)}
              {placed.map(({ block, lane }) => <button key={block.id} type="button" onClick={() => setOpen({ ...block, facility: { name: facility.name, kind: facility.kind } })}
                className="absolute flex items-center gap-1 overflow-hidden rounded-md px-2 text-left text-xs"
                title={`${block.code} · ${block.startTime}–${block.endTime} · ${block.reserverName}`}
                style={{ ...cssVar(RESERVATION_COLORS[block.status] ?? '--gry'), left: pos(block.startTime), width: width(block), top: `${22 + lane * 34 + 3}px`, height: '28px',
                  background: 'color-mix(in srgb, var(--c) 16%, var(--panel))', border: '1px solid color-mix(in srgb, var(--c) 45%, transparent)' }}>
                <b className="shrink-0">{block.startTime}</b><span className="truncate">{block.reserverName}{block.unitNumber && ` · ${block.unitNumber}`}{facility.mode === 'SHARED' && ` · ${block.participants} org`}</span>
              </button>)}
            </div>
          </section>;
        })}
      </div>
    </QueryState>
    {booking && <BookDialog facility={booking.facility} date={date} startTime={booking.startTime} onClose={() => setBooking(undefined)} />}
    {open && <ReservationDialog reservation={open} onClose={() => setOpen(undefined)} />}
  </Card>;
}

function BookDialog({ facility, date, startTime, onClose }: { facility: Facility; date: string; startTime?: string; onClose: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const units = useResource<Unit[]>('/units');
  const today = todayIn(user?.company?.timezone);
  const [start, setStart] = useState(startTime ?? facility.openTime);
  const [end, setEnd] = useState(hhmm(Math.min(minutes(startTime ?? facility.openTime) + facility.slotMinutes, facility.closeMinute)));
  const times = Array.from({ length: (facility.closeMinute - facility.openMinute) / facility.slotMinutes + 1 }, (_, index) => hhmm(facility.openMinute + index * facility.slotMinutes));
  const duration = minutes(end) - minutes(start);
  const fee = Math.round(facility.pricePerHour * Math.max(0, duration) / 60);
  const save = useWrite((form: FormData) => post<Reservation>('/facility-reservations', {
    facilityId: facility.id, date: Text(form, 'date'), startTime: start, endTime: end, unitId: Text(form, 'unitId') || undefined,
    reserverName: Text(form, 'reserverName') || undefined, phone: Text(form, 'phone') || undefined, participants: NumberField(form, 'participants'), purpose: Text(form, 'purpose') || undefined,
  }), ({ data }) => { toast(data.status === 'PENDING' ? `Reservasi ${data.code} menunggu persetujuan SPV/admin` : `Reservasi ${data.code} terkonfirmasi`); onClose(); });

  return <Modal open title={`Pesan ${facility.name}`} onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} disabled={duration <= 0 || duration > facility.maxMinutes}
      action={fee ? `Simpan reservasi · ${rp(fee)}` : 'Simpan reservasi'}>
      <label>Tanggal<input name="date" type="date" required min={today} defaultValue={date < today ? today : date} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label>Mulai<select value={start} onChange={(event) => { setStart(event.target.value); if (minutes(end) <= minutes(event.target.value)) setEnd(hhmm(minutes(event.target.value) + facility.slotMinutes)); }}>
          {times.slice(0, -1).map((time) => <option key={time}>{time}</option>)}
        </select></label>
        <label>Selesai<select value={end} onChange={(event) => setEnd(event.target.value)}>
          {times.filter((time) => minutes(time) > minutes(start)).map((time) => <option key={time}>{time}</option>)}
        </select></label>
      </div>
      {duration > facility.maxMinutes && <p className="text-sm text-danger md:col-span-2">Durasi maksimal {facility.maxMinutes / 60} jam.</p>}
      <label>Unit penghuni<select name="unitId" defaultValue="">
        <option value="">Bukan penghuni / tamu luar</option>
        {units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}
      </select></label>
      <label>Nama pemesan<input name="reserverName" maxLength={120} placeholder="Kosongkan bila penghuni unit yang dipilih" /></label>
      <label>Telepon<input name="phone" maxLength={30} /></label>
      <label>Jumlah orang<input name="participants" type="number" required min={1} max={facility.capacity} defaultValue={1} /></label>
      <label className="md:col-span-2">Keperluan<input name="purpose" maxLength={300} placeholder="Mis. rapat warga, ulang tahun anak" /></label>
      {facility.rules && <p className="whitespace-pre-line text-sm text-muted md:col-span-2">Aturan: {facility.rules}</p>}
      {facility.requiresApproval && <p className="text-sm text-muted md:col-span-2">Fasilitas ini perlu persetujuan SPV/admin sebelum terkonfirmasi.</p>}
    </Form>
  </Modal>;
}

function ReservationsTab() {
  const { user } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const facilities = useResource<Facility[]>('/facilities');
  const filters = useFilters({ status: 'PENDING,CONFIRMED' }, 'facilityId');
  const list = useList<Reservation>(`/facility-reservations?${filters.params}`);
  const [open, setOpen] = useState<Reservation>();
  return <Card title="Daftar reservasi">
    <ListFilters filters={filters} search="Nomor, nama, atau telepon" periodLabel="Tanggal pakai"
      status={[['PENDING,CONFIRMED', 'Aktif'], ...Object.entries(RESERVATION_STATUS)]}
      kind={{ label: 'Fasilitas', options: (facilities.data ?? []).map((row) => [row.id, row.name] as [string, string]) }} />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada reservasi" columns={[
        { label: 'Reservasi', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{row.facility?.name}</p></> },
        { label: 'Waktu', render: (row) => <>{fd(row.date, row.date.slice(0, 4) !== today.slice(0, 4))}<p className="text-xs text-muted">{row.startTime}–{row.endTime}</p></> },
        { label: 'Pemesan', render: (row) => <>{row.reserverName}<p className="text-xs text-muted">{[row.unitNumber && `Unit ${row.unitNumber}`, `${row.participants} orang`, row.phone].filter(Boolean).join(' · ')}</p></> },
        { label: 'Biaya', render: (row) => row.fee ? <>{rp(row.fee)}<p className="text-xs text-muted">{row.refundedAt ? 'Dikembalikan' : row.paidAt ? 'Lunas' : 'Belum dibayar'}</p></> : <span className="text-muted">Gratis</span> },
        { label: 'Status', render: (row) => <Chip color={RESERVATION_COLORS[row.status] ?? '--gry'}>{RESERVATION_STATUS[row.status] ?? row.status}</Chip> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row)}>Detail</button> },
      ]} />{list.pages}
    </QueryState>
    {open && <ReservationDialog reservation={open} onClose={() => setOpen(undefined)} />}
  </Card>;
}

function ReservationDialog({ reservation: row, onClose }: { reservation: Reservation; onClose: () => void }) {
  const { user, can } = useAuth();
  const clock = (value: string) => new Date(value).toLocaleTimeString('id-ID', { timeZone: user?.company?.timezone, hour: '2-digit', minute: '2-digit' });
  const toast = useToast();
  const [task, setTask] = useState<'approve' | 'reject' | 'pay' | 'cancel'>();
  const [picked, setMethod] = useState('CASH');
  const { methods, method } = useReceiveMethods(picked);
  const act = useWrite((form: FormData) => {
    if (task === 'pay') return post(`/facility-reservations/${row.id}/pay`, { method, reference: Text(form, 'reference') || undefined });
    if (task === 'cancel') return post(`/facility-reservations/${row.id}/cancel`, { reason: Text(form, 'reason'), refundMethod: Text(form, 'refund') || undefined });
    return post(`/facility-reservations/${row.id}/${task}`, { note: Text(form, 'note') || undefined });
  }, () => { toast({ approve: 'Reservasi disetujui', reject: 'Reservasi ditolak', pay: 'Pembayaran dicatat', cancel: 'Reservasi dibatalkan' }[task!]); onClose(); });
  const active = row.status === 'PENDING' || row.status === 'CONFIRMED';
  const payable = row.fee > 0 && !row.paidAt && (row.status === 'CONFIRMED' || row.status === 'COMPLETED');

  return <Modal open title={`${row.code} · ${row.facility?.name ?? 'Reservasi'}`} onClose={() => { if (!act.isPending) onClose(); }}>
    <div className="space-y-4">
      <Chip color={RESERVATION_COLORS[row.status] ?? '--gry'}>{RESERVATION_STATUS[row.status] ?? row.status}</Chip>
      <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Waktu</dt><dd className="m-0">{fd(row.date, true)} · {row.startTime}–{row.endTime}</dd>
        <dt className="text-muted">Pemesan</dt><dd className="m-0">{row.reserverName}{row.unitNumber && ` · Unit ${row.unitNumber}`}{row.phone && ` · ${row.phone}`}</dd>
        <dt className="text-muted">Jumlah orang</dt><dd className="m-0">{row.participants}</dd>
        {row.enteredAt && <><dt className="text-muted">Keluar masuk</dt><dd className="m-0">{row.entered} masuk pukul {clock(row.enteredAt)}{row.exitedAt && ` · ${row.exited} keluar, terakhir pukul ${clock(row.exitedAt)}`}{row.entered > row.exited && ` · ${row.entered - row.exited} masih di dalam`}</dd></>}
        {row.purpose && <><dt className="text-muted">Keperluan</dt><dd className="m-0">{row.purpose}</dd></>}
        <dt className="text-muted">Biaya</dt><dd className="m-0">{row.fee ? rp(row.fee) : 'Gratis'}
          {row.paidAt && ` · lunas (${PAYMENT_METHODS[row.paymentMethod!]}, ${row.receiptNumber})`}{row.refundedAt && ` · dikembalikan (${PAYMENT_METHODS[row.refundMethod!]})`}</dd>
        {row.createdByName && <><dt className="text-muted">Dicatat oleh</dt><dd className="m-0">{row.createdByName}</dd></>}
        {row.decisionNote && <><dt className="text-muted">Catatan persetujuan</dt><dd className="m-0">{row.decisionNote}{row.decidedByName && ` · ${row.decidedByName}`}</dd></>}
        {row.cancelReason && <><dt className="text-muted">Alasan batal</dt><dd className="m-0">{row.cancelReason}{row.cancelledByName && ` · ${row.cancelledByName}`}</dd></>}
      </dl>
      {!task && <div className="flex flex-wrap gap-2">
        {row.status === 'PENDING' && can('facility.approve') && <>
          <button className="btn s p" onClick={() => setTask('approve')}>Setujui</button>
          <button className="btn s" onClick={() => setTask('reject')}>Tolak</button>
        </>}
        {payable && can('facility.book') && <button className="btn s p" onClick={() => setTask('pay')}>Catat pembayaran</button>}
        {active && can('facility.book') && <button className="btn s d" onClick={() => setTask('cancel')}>Batalkan</button>}
      </div>}
      {task && <Form onSubmit={(form) => act.mutate(form)} pending={act.isPending} error={act.error}
        action={{ approve: 'Setujui reservasi', reject: 'Tolak reservasi', pay: `Catat pembayaran ${rp(row.fee)}`, cancel: 'Batalkan reservasi' }[task]}>
        {task === 'approve' && <label className="md:col-span-2">Catatan (opsional)<input name="note" maxLength={300} /></label>}
        {task === 'reject' && <label className="md:col-span-2">Alasan ditolak<input name="note" required minLength={3} maxLength={300} /></label>}
        {task === 'pay' && <>
          <fieldset className="pay-methods md:col-span-2"><legend>Metode pembayaran</legend>
            {methods.map(([value, label]) => <label key={value} className={method === value ? 'on' : ''}>
              <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} />{label}
            </label>)}
          </fieldset>
          <label className="md:col-span-2">Referensi<input name="reference" maxLength={120} placeholder="Kosongkan untuk nomor otomatis" /></label>
        </>}
        {task === 'cancel' && <>
          <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label>
          {row.paidAt && <label className="md:col-span-2">Uang yang sudah dibayar<select name="refund" defaultValue="">
            <option value="">Tidak dikembalikan (hangus)</option>
            {can('facility.approve') && Object.entries(PAYMENT_METHODS).map(([value, label]) => <option key={value} value={value}>Dikembalikan · {label}</option>)}
          </select></label>}
          {row.paidAt && !can('facility.approve') && <p className="text-xs text-muted md:col-span-2">Pengembalian uang hanya bisa dicatat SPV/admin.</p>}
        </>}
      </Form>}
    </div>
  </Modal>;
}
