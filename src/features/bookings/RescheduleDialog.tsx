'use client';

import { Modal, useToast } from '@/components/ui';
import { Form, Text, useWrite } from '@/components/Workspace';
import { api } from '@/lib/api';
import { fd } from '@/lib/format';
import { RENT_UNITS, type Booking } from './types';

export const RESCHEDULABLE_STATUSES = ['DRAFT', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED'];

/** Pindah jadwal sebelum check-in: durasi dan harga tetap, jatuh tempo tagihan awal ikut pindah. */
export function RescheduleDialog({ booking, today, onClose }: { booking: Booking & { rentType: string; quantity: number }; today: string; onClose: () => void }) {
  const toast = useToast();
  const write = useWrite((startDate: string) => api<{ startDate: string; endDate: string }>(`/bookings/${booking.id}`, {
    method: 'PATCH', headers: { 'If-Match': String(booking.version) }, body: JSON.stringify({ startDate }),
  }), ({ data }) => {
    toast(`${booking.code} dipindah ke ${fd(data.startDate, true)} – ${fd(data.endDate, true)}`);
    onClose();
  });
  const duration = booking.rentType === 'CUSTOM' ? 'jumlah malam' : `${booking.quantity} ${RENT_UNITS[booking.rentType] ?? 'periode'}`;
  return <Modal open title={`Ubah jadwal ${booking.code}`} onClose={() => { if (!write.isPending) onClose(); }}>
    <Form onSubmit={(form) => write.mutate(Text(form, 'startDate'))} pending={write.isPending} error={write.error} action="Pindahkan jadwal">
      <p className="text-sm text-muted md:col-span-2">
        Jadwal sekarang <b>{fd(booking.startDate, true)} – {fd(booking.endDate, true)}</b> di unit {booking.unit.number}.
        Durasi ({duration}) dan harga tetap; tanggal selesai dihitung otomatis. Untuk menambah durasi, pakai Perpanjang setelah check-in.
      </p>
      <label>Tanggal mulai baru<input name="startDate" type="date" min={today} defaultValue={booking.startDate.slice(0, 10)} required /></label>
    </Form>
  </Modal>;
}
