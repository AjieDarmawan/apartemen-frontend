'use client';

import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';
import { BOOKING_STATUS, type Booking, type Unit } from './types';

type Availability = { id: string; number: string; available: boolean };

const REASONS: Record<string, string> = {
  INACTIVE: 'Unit ini sedang dinonaktifkan.',
  MAINTENANCE: 'Unit ini sedang dalam perbaikan.',
};

/** Menjelaskan kenapa unit tidak bisa dibooking, lalu menawarkan tanggal atau unit lain yang tinggal diklik. */
export function BookingConflict({ reason, unitId, units, startDate, endDate, onApply }: {
  reason: string | null; unitId: string; units: Unit[]; startDate: string; endDate: string;
  onApply: (change: { unitId?: string; startDate?: string }) => void;
}) {
  const { can } = useAuth();
  const unit = units.find((row) => row.id === unitId);
  const code = reason?.match(/^Bentrok dengan (\S+)$/)?.[1];
  const found = useResource<Booking[]>(`/bookings?pageSize=5&q=${encodeURIComponent(code ?? '')}`, Boolean(code) && can('booking.view'));
  const booking = found.data?.find((row) => row.code === code);
  const free = useResource<Availability[]>(`/availability?start=${startDate}&end=${endDate}${unit ? `&propertyId=${unit.propertyId}` : ''}`);
  const typeOf = (id: string) => units.find((row) => row.id === id)?.unitType;
  const sameType = (id: string) => Number(typeOf(id)?.id === unit?.unitType.id);
  const others = (free.data ?? []).filter((row) => row.available && row.id !== unitId)
    .sort((first, second) => sameType(second.id) - sameType(first.id));

  return <div className="space-y-3">
    <div className="alert" role="alert">
      <TriangleAlert className="ic shrink-0" size={18} aria-hidden />
      <div>
        <b>Unit {unit?.number} tidak tersedia {fd(startDate)} – {fd(endDate, true)}</b>
        {code ? <p>Sudah dipakai booking {booking
          ? <><Link href={`/booking/${booking.id}`} className="font-bold underline underline-offset-2">{code}</Link> atas nama {booking.guest.fullName}, {fd(booking.startDate)} – {fd(booking.endDate, true)} ({BOOKING_STATUS[booking.status] ?? booking.status}).</>
          : `${code}.`}</p>
          : <p>{REASONS[reason ?? ''] ?? `${reason}.`}</p>}
        {booking && booking.endDate <= startDate && <p>Masa sewanya sudah habis, tapi penyewanya belum check-out. {can('checkout.process')
          ? <><Link href={`/check-out?q=${code}`} className="font-bold underline underline-offset-2">Proses check-out</Link> dulu, atau pilih unit lain.</>
          : 'Minta petugas memproses check-out dulu, atau pilih unit lain.'}</p>}
      </div>
    </div>
    {booking && booking.endDate > startDate && <div>
      <p className="mb-2 text-sm font-bold">Tetap di unit ini, ganti tanggal</p>
      <button type="button" className="btn s" onClick={() => onApply({ startDate: booking.endDate })}>Mulai {fd(booking.endDate)}</button>
    </div>}
    <div>
      <p className="mb-2 text-sm font-bold">Tanggal tetap, pindah unit</p>
      <QueryState pending={free.isPending} error={free.error}>
        {others.length ? <div className="flex flex-wrap gap-2">
          {others.slice(0, 6).map((row) => <button key={row.id} type="button" className="btn s" onClick={() => onApply({ unitId: row.id })}>
            {row.number}{typeOf(row.id) && ` · ${typeOf(row.id)!.name}`}
          </button>)}
        </div> : <p className="text-sm text-muted">Tidak ada unit lain yang kosong di tanggal ini. Coba tanggal lain.</p>}
        {others.length > 6 && <p className="mt-2 text-sm text-muted">{others.length - 6} unit kosong lainnya bisa dipilih di isian Unit.</p>}
      </QueryState>
    </div>
  </div>;
}
