'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, BedDouble, CalendarCheck, CalendarPlus, CalendarX, Car, CircleDollarSign, DoorOpen, FileText, Home, KeyRound, LogOut,
  MessageSquareWarning, Moon, Package, TicketCheck, UserPlus, UserRound, Users, Waves, Wrench, type LucideIcon,
} from 'lucide-react';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, cssVar, Empty, Kpi, PageHeader } from '@/components/ui';
import { QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { fd, longDate } from '@/lib/format';
import { BOOKING_COLORS, BOOKING_STATUS } from '@/features/bookings/types';
import { UnitOccupantsDialog } from '@/features/units/UnitOccupants';
import { GUEST_COLORS, GUEST_STATUS } from './labels';

type Group = 'STAY' | 'PAYMENT' | 'REPORT' | 'PARCEL' | 'VISITOR' | 'FACILITY' | 'HOUSEHOLD';
type Event = {
  id: string; at: string; endAt: string | null; group: Group; type: string; title: string; detail: string | null;
  status: { label: string; tone: 'ok' | 'wait' | 'bad' | 'off' } | null; unitId: string | null; unitNumber: string | null; bookingId: string | null; actorId: string | null;
};
type Stay = {
  bookingId: string; code: string; status: string; unitId: string; unitNumber: string; propertyName: string | null; startDate: string; endDate: string;
  checkInAt: string | null; checkOutAt: string | null; lived: boolean; nights: number;
};
type Journey = {
  guest: { id: string; fullName: string; phone: string; email: string | null; status: string; notes: string | null };
  groups: Group[]; summary: { stays: number; units: number; nights: number; reports: number }; stays: Stay[]; events: Event[]; truncated: boolean; users: Record<string, string>;
};

const GROUPS: Record<Group, { label: string; color: string }> = {
  STAY: { label: 'Booking & tinggal', color: '--blu' }, PAYMENT: { label: 'Pembayaran', color: '--grn' }, REPORT: { label: 'Komplain & tiket', color: '--red' },
  PARCEL: { label: 'Paket', color: '--amb' }, VISITOR: { label: 'Tamu', color: '--vio' }, FACILITY: { label: 'Fasilitas', color: '--cya' }, HOUSEHOLD: { label: 'Keluarga, kartu & kendaraan', color: '--gry' },
};
const ICONS: Record<string, LucideIcon> = {
  REGISTERED: UserPlus, BOOKED: CalendarPlus, CONFIRMED: CalendarCheck, RESCHEDULED: CalendarPlus, EXTENDED: CalendarPlus, CANCELLED: CalendarX, EXPIRED: CalendarX,
  CONTRACT: FileText, CHECKIN: DoorOpen, CHECKOUT: LogOut, PAID: CircleDollarSign, REFUND: CircleDollarSign, COMPLAINT: MessageSquareWarning, TICKET: Wrench, SERVICE: Wrench,
  PARCEL: Package, VISITOR: UserRound, FACILITY: Waves, MEMBER: Users, CARD: KeyRound, VEHICLE: Car,
};
const TONES = { ok: '--grn', wait: '--amb', bad: '--red', off: '--gry' } as const;
const END: Record<string, string> = { PARCEL: 'diserahkan', VISITOR: 'pulang', FACILITY: 'sampai' };
const PAGE = 40;

export function GuestJourneyPage({ id }: { id: string }) {
  const { user } = useAuth();
  const timeZone = user?.company?.timezone ?? 'Asia/Jakarta';
  const query = useResource<Journey>(`/guests/${id}/journey`);
  const data = query.data;
  const [group, setGroup] = useState<Group | ''>('');
  const [shown, setShown] = useState(PAGE);
  const [unit, setUnit] = useState<{ id: string; number: string }>();

  const day = (at: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
  const time = (at: string) => new Date(at).toLocaleTimeString('id-ID', { timeZone, hour: '2-digit', minute: '2-digit' });
  const counts = (data?.events ?? []).reduce<Partial<Record<Group, number>>>((all, row) => ({ ...all, [row.group]: (all[row.group] ?? 0) + 1 }), {});
  const events = (data?.events ?? []).filter((row) => !group || row.group === group);
  const days = events.slice(0, shown).reduce<[string, Event[]][]>((all, row) => {
    const key = day(row.at);
    const last = all.at(-1);
    if (last?.[0] === key) last[1].push(row); else all.push([key, [row]]);
    return all;
  }, []);
  const ended = (row: Event) => row.endAt && `${END[row.type] ?? 'selesai'} ${day(row.endAt) === day(row.at) ? '' : `${fd(day(row.endAt), true)} `}${time(row.endAt)}`;
  const choose = (value: Group | '') => { setGroup(value); setShown(PAGE); };

  return <>
    <Link href="/penyewa" className="btn s mb-3"><ArrowLeft size={15} aria-hidden />Daftar penyewa</Link>
    <PageHeader title={data ? <>{data.guest.fullName} <Chip color={GUEST_COLORS[data.guest.status] ?? '--gry'}>{GUEST_STATUS[data.guest.status] ?? data.guest.status}</Chip></> : 'Perjalanan penyewa'}
      subtitle={data && <><PhoneLink phone={data.guest.phone} />{data.guest.email && ` · ${data.guest.email}`}</>} />
    <QueryState pending={query.isPending} error={query.error}>
      {data && <div className="space-y-4">
        {data.guest.notes && <p className="note">Catatan: {data.guest.notes}</p>}
        <div className="kpis report-kpis">
          <Kpi label="Kali menginap" value={data.summary.stays} icon={BedDouble} />
          <Kpi label="Unit pernah ditempati" value={data.summary.units} icon={Home} color="--blu" />
          <Kpi label="Total malam" value={data.summary.nights} icon={Moon} color="--vio" />
          {data.groups.includes('REPORT') && <Kpi label="Komplain & tiket" value={data.summary.reports} icon={TicketCheck} color="--red" />}
        </div>

        <Card title="Unit dan masa sewa" subtitle="Klik nomor unit untuk melihat siapa saja yang pernah tinggal di sana.">
          {data.stays.length === 0 ? <Empty>Belum pernah booking</Empty> : <ul className="divide-y divide-line">
            {data.stays.map((row) => <li key={row.bookingId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <button type="button" className="font-bold text-primary hover:underline" onClick={() => setUnit({ id: row.unitId, number: row.unitNumber })}>Unit {row.unitNumber}</button>
                {row.propertyName && <span className="text-muted"> · {row.propertyName}</span>}
                <p className="text-sm">{fd(row.startDate, true)} – {fd(row.endDate, true)}{row.lived && ` · sudah tinggal ${row.nights} malam`}</p>
                {row.checkInAt && <p className="text-xs text-muted">Masuk {fd(day(row.checkInAt), true)} {time(row.checkInAt)}{row.checkOutAt && ` · keluar ${fd(day(row.checkOutAt), true)} ${time(row.checkOutAt)}`}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2"><Chip color={BOOKING_COLORS[row.status] ?? '--gry'}>{BOOKING_STATUS[row.status] ?? row.status}</Chip>
                <Link className="btn s" href={`/booking/${row.bookingId}`}>{row.code}</Link></div>
            </li>)}
          </ul>}
        </Card>

        <Card title="Perjalanan" subtitle="Semua kejadian, dari yang terbaru.">
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Saring kejadian">
            <button type="button" className={group ? 'btn s' : 'btn s p'} aria-pressed={!group} onClick={() => choose('')}>Semua ({data.events.length})</button>
            {data.groups.filter((value) => counts[value]).map((value) => <button key={value} type="button" className={group === value ? 'btn s p' : 'btn s'} aria-pressed={group === value} onClick={() => choose(value)}>{GROUPS[value].label} ({counts[value]})</button>)}
          </div>
          <div className="space-y-5">
            {days.map(([date, rows]) => <section key={date}>
              <h3 className="mb-2 text-sm text-muted">{longDate(date)}</h3>
              <ol className="ml-4 space-y-4 border-l border-line">
                {rows.map((row) => {
                  const Icon = ICONS[row.type] ?? CalendarCheck;
                  const meta = [time(row.at), ended(row), row.unitNumber && `Unit ${row.unitNumber}`, row.actorId && data.users[row.actorId] && `oleh ${data.users[row.actorId]}`].filter(Boolean).join(' · ');
                  return <li key={row.id} className="relative pl-7">
                    <span aria-hidden style={{ ...cssVar(GROUPS[row.group].color), color: 'var(--c)', background: 'color-mix(in srgb,var(--c) 14%,var(--panel))' }} className="absolute -left-4 top-0 grid h-8 w-8 place-items-center rounded-full"><Icon size={16} /></span>
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0 flex-1 basis-60">
                        <p className="line-clamp-2 break-words font-semibold">{row.bookingId ? <Link className="hover:underline" href={`/booking/${row.bookingId}`}>{row.title}</Link> : row.title}</p>
                        {row.detail && <p className="line-clamp-2 break-words text-sm">{row.detail}</p>}
                        <p className="text-xs text-muted">{meta}</p>
                      </div>
                      {row.status && <Chip color={TONES[row.status.tone]}>{row.status.label}</Chip>}
                    </div>
                  </li>;
                })}
              </ol>
            </section>)}
          </div>
          {events.length > shown && <button type="button" className="btn mt-5" onClick={() => setShown(shown + PAGE)}>Tampilkan {Math.min(PAGE, events.length - shown)} lagi</button>}
          {data.truncated && events.length <= shown && <p className="note mt-4">Riwayatnya sangat panjang, jadi kejadian yang paling lama tidak ditampilkan.</p>}
        </Card>
      </div>}
    </QueryState>
    <UnitOccupantsDialog unit={unit} onClose={() => setUnit(undefined)} />
  </>;
}
