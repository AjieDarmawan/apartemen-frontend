'use client';

import { useState } from 'react';
import { ErrorState, Modal, useToast } from '@/components/ui';
import { Form, NumberField, Text, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { fd, rp } from '@/lib/format';
import { RENT_TYPES, RENT_UNITS, type Booking } from './types';

export const EXTENDABLE_STATUSES = ['CONFIRMED', 'CHECKED_IN'];

type ExtensionQuote = {
  startDate: string; endDate: string; nights: number; quantity: number; unitPrice: number;
  subtotal: number; discount: number; total: number; available: boolean; reason: string | null; discountNeedsPermission: boolean;
};

/** Perpanjang sewa: hitung dulu (periode, tarif, ketersediaan), lalu simpan dan terbitkan invoice perpanjangan. */
export function ExtendDialog({ booking, onClose }: { booking: Booking & { rentType: string }; onClose: () => void }) {
  const toast = useToast();
  const custom = booking.rentType === 'CUSTOM';
  const [preview, setPreview] = useState<{ input: Record<string, unknown>; data: ExtensionQuote }>();
  const estimate = useWrite(async (input: Record<string, unknown>) => ({
    input, data: (await post<ExtensionQuote>(`/bookings/${booking.id}/extend/quote`, input)).data,
  }), setPreview);
  const save = useWrite((input: Record<string, unknown>) => api(`/bookings/${booking.id}/extend`, {
    method: 'POST', headers: { 'If-Match': String(booking.version) }, body: JSON.stringify(input),
  }), () => {
    toast(`${booking.code} diperpanjang sampai ${preview ? fd(preview.data.endDate, true) : ''}`);
    onClose();
  });
  const busy = estimate.isPending || save.isPending;

  return <Modal open title={`Perpanjang ${booking.code}`} onClose={() => { if (!busy) onClose(); }}>
    <div className="space-y-4" onChange={() => setPreview(undefined)}>
      <p className="text-sm text-muted">
        Unit {booking.unit.number} · {booking.guest.fullName} · sewa {RENT_TYPES[booking.rentType]?.toLowerCase() ?? booking.rentType} saat ini berakhir <b>{fd(booking.endDate, true)}</b>.
        Tarif mengikuti harga yang berlaku di tanggal mulai perpanjangan, tanpa deposit tambahan.
      </p>
      <Form pending={estimate.isPending} error={estimate.error} action="Hitung perpanjangan" onSubmit={(form) => estimate.mutate({
        ...(custom ? { endDate: Text(form, 'endDate') } : { quantity: NumberField(form, 'quantity') }),
        discount: NumberField(form, 'discount'), notes: Text(form, 'notes') || undefined,
      })}>
        {custom ? <label>Tanggal selesai baru<input name="endDate" type="date" min={booking.endDate} required /></label>
          : <label>Tambah durasi ({RENT_UNITS[booking.rentType] ?? 'periode'})<input name="quantity" type="number" min={1} max={365} defaultValue={1} required /></label>}
        <label>Diskon (Rp)<input name="discount" type="number" min={0} defaultValue={0} /></label>
        <label className="md:col-span-2">Catatan<textarea name="notes" maxLength={500} placeholder="Opsional, mis. permintaan penyewa via WhatsApp" /></label>
      </Form>
      {preview && <div className="space-y-3 rounded-panel border border-line p-4">
        <dl className="grid grid-cols-[1fr_auto] gap-2 text-sm">
          <dt>Periode perpanjangan</dt><dd className="m-0 text-right">{fd(preview.data.startDate, true)} – {fd(preview.data.endDate, true)}</dd>
          <dt>{custom ? `${preview.data.nights} malam` : `${preview.data.quantity} ${RENT_UNITS[booking.rentType]}`} × {rp(preview.data.unitPrice)}</dt><dd className="m-0 text-right">{rp(preview.data.subtotal)}</dd>
          {preview.data.discount > 0 && <><dt>Diskon</dt><dd className="m-0 text-right">− {rp(preview.data.discount)}</dd></>}
          <dt className="font-bold">Invoice perpanjangan</dt><dd className="m-0 text-right font-bold">{rp(preview.data.total)}</dd>
        </dl>
        {!preview.data.available && <p role="alert">{preview.data.reason}</p>}
        {preview.data.discountNeedsPermission && <p role="alert">Diskon melebihi batas. Minta petugas dengan izin diskon untuk menyimpan perpanjangan ini.</p>}
        <p className="text-sm text-muted">Sewa berakhir {fd(preview.data.endDate, true)}. Invoice jatuh tempo {fd(preview.data.startDate, true)}.</p>
        {save.error && <ErrorState error={save.error} />}
        <button className="btn p" disabled={busy || !preview.data.available || preview.data.discountNeedsPermission} onClick={() => save.mutate(preview.input)}>
          {save.isPending ? 'Memproses…' : 'Perpanjang sewa'}
        </button>
      </div>}
    </div>
  </Modal>;
}
