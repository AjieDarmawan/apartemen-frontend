'use client';

import { useState } from 'react';
import { Modal, useToast } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { rp } from '@/lib/format';
import type { Booking } from '@/features/bookings/types';

/** Status booking yang boleh menerima tagihan tambahan (sama dengan aturan backend POST /invoices). */
export const CHARGEABLE_STATUSES = ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'] as const;

const REASONS = ['Keterlambatan pembayaran', 'Kerusakan fasilitas', 'Kehilangan kunci / kartu akses', 'Pelanggaran tata tertib', 'Biaya listrik / air tambahan', 'Biaya laundry', 'Biaya cleaning tambahan'];

/** Dialog membuat invoice denda/biaya tambahan manual. Tanpa `booking`, user memilih booking dari daftar. */
export function ManualChargeDialog({ booking, onClose }: { booking?: Booking; onClose: () => void }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [bookingId, setBookingId] = useState(booking?.id ?? '');
  const [type, setType] = useState<'PENALTY' | 'ADDITIONAL'>('PENALTY');
  const [amount, setAmount] = useState(0);
  // Backend hanya menerima satu status per query; ambil ketiganya lalu gabungkan.
  const lists = [
    useResource<Booking[]>('/bookings?status=CONFIRMED&pageSize=100', !booking),
    useResource<Booking[]>('/bookings?status=CHECKED_IN&pageSize=100', !booking),
    useResource<Booking[]>('/bookings?status=CHECKED_OUT&pageSize=100', !booking),
  ];
  const term = search.trim().toLowerCase();
  const options = lists.flatMap((list) => list.data ?? [])
    .filter((row) => !term || [row.code, row.unit.number, row.guest.fullName].some((value) => value.toLowerCase().includes(term)));
  const selected = booking ?? options.find((row) => row.id === bookingId);
  const save = useWrite((input: Record<string, unknown>) => post('/invoices', input), () => {
    toast(`${type === 'PENALTY' ? 'Denda' : 'Biaya tambahan'} ${rp(amount)} ditagihkan ke ${selected?.code ?? 'booking'}`);
    onClose();
  });

  return <Modal open title="Tagihan manual" onClose={() => { if (!save.isPending) onClose(); }}>
    <QueryState pending={!booking && lists.some((list) => list.isPending)} error={lists.find((list) => list.error)?.error}>
      <Form pending={save.isPending} error={save.error} action="Buat invoice" onSubmit={(form) => save.mutate({
        bookingId: selected?.id, type, amount: NumberField(form, 'amount'), reason: Text(form, 'reason'),
      })}>
        {booking ? <p className="md:col-span-2"><b>{booking.code}</b> · Unit {booking.unit.number} · {booking.guest.fullName}</p> : <>
          <label>Cari booking<input type="search" value={search} placeholder="Kode, unit, atau nama" onChange={(event) => setSearch(event.target.value)} /></label>
          <label>Booking<select required value={bookingId} onChange={(event) => setBookingId(event.target.value)}>
            <option value="">{options.length ? 'Pilih booking' : 'Tidak ada booking yang cocok'}</option>
            {options.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.unit.number} · {row.guest.fullName}</option>)}
          </select></label>
        </>}
        <label>Jenis<select value={type} onChange={(event) => setType(event.target.value as 'PENALTY' | 'ADDITIONAL')}>
          <option value="PENALTY">Denda</option><option value="ADDITIONAL">Biaya tambahan</option>
        </select></label>
        <label>Jumlah (Rp)<input name="amount" type="number" min={1} step={1} required value={amount || ''} onChange={(event) => setAmount(Math.max(0, Math.trunc(event.target.valueAsNumber || 0)))} /></label>
        <label className="md:col-span-2">Alasan<input name="reason" list="manual-charge-reasons" required minLength={3} maxLength={300} placeholder="Wajib diisi, tercatat di audit log" />
          <datalist id="manual-charge-reasons">{REASONS.map((reason) => <option key={reason} value={reason} />)}</datalist>
        </label>
        {selected && amount > 0 && <p className="text-sm md:col-span-2">Invoice {type === 'PENALTY' ? 'denda' : 'biaya tambahan'} sebesar <b>{rp(amount)}</b> akan diterbitkan untuk {selected.code}. Pembayarannya dicatat di menu Tagihan &amp; pembayaran.</p>}
      </Form>
    </QueryState>
  </Modal>;
}
