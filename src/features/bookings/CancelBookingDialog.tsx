'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { api } from '@/lib/api';
import { rp } from '@/lib/format';
import type { Booking, BookingDetail } from './types';

/** Batalkan booking. Bila sudah ada pembayaran terverifikasi, perlakuannya mengikuti pengaturan `cancelPaidPolicy`. */
export function CancelBookingDialog({ booking, onClose, onDone }: { booking: Booking; onClose: () => void; onDone?: () => void }) {
  const detail = useResource<BookingDetail>(`/bookings/${booking.id}`);
  const terms = detail.data?.paymentTerms;
  const paid = terms?.verifiedPaid ?? 0;
  const [refund, setRefund] = useState<number>();
  const refundAmount = refund ?? paid;
  const cancel = useWrite((input: Record<string, unknown>) => api(`/bookings/${booking.id}/cancel`, {
    // Versi diambil dari detail terbaru agar tidak bentrok dengan perubahan sejak daftar dimuat.
    method: 'POST', headers: { 'If-Match': String(detail.data?.version ?? booking.version) }, body: JSON.stringify(input),
  }), () => { onClose(); onDone?.(); });

  const blocked = !!terms && (terms.pendingPayments > 0 || (paid > 0 && terms.cancelPolicy === 'BLOCK'));
  return <Modal open title={`Batalkan ${booking.code}`} onClose={() => { if (!cancel.isPending) onClose(); }}>
    <QueryState pending={detail.isPending} error={detail.error}>
      {terms && <div className="space-y-4">
        {terms.pendingPayments > 0 ? <p role="alert">Ada {terms.pendingPayments} pembayaran menunggu verifikasi. Verifikasi atau tolak dulu sebelum membatalkan.</p>
          : paid === 0 ? <p>Belum ada pembayaran terverifikasi. Tagihan booking ini akan dibatalkan.</p>
          : terms.cancelPolicy === 'BLOCK' ? <p role="alert">Booking sudah dibayar {rp(paid)}. Pengaturan perusahaan tidak mengizinkan pembatalan booking yang sudah dibayar.</p>
          : terms.cancelPolicy === 'FORFEIT' ? <p>Sudah dibayar <b>{rp(paid)}</b>. Sesuai pengaturan, pembayaran ini <b>hangus</b> dan tidak dikembalikan.</p>
          : terms.cancelPolicy === 'REFUND' ? <p>Sudah dibayar <b>{rp(paid)}</b>. Sesuai pengaturan, seluruhnya <b>dikembalikan</b> lewat refund yang perlu disetujui di menu Deposit &amp; denda.</p>
          : <p>Sudah dibayar <b>{rp(paid)}</b>. Tentukan berapa yang dikembalikan; sisanya hangus. Refund perlu disetujui di menu Deposit &amp; denda.</p>}
        {!blocked && <Form pending={cancel.isPending} error={cancel.error} action="Batalkan booking" onSubmit={(form) => cancel.mutate({
          reason: Text(form, 'reason'), ...(paid > 0 && terms.cancelPolicy === 'CHOOSE' ? { refundAmount } : {}),
        })}>
          {paid > 0 && terms.cancelPolicy === 'CHOOSE' && <div className="space-y-2 md:col-span-2">
            <label>Dikembalikan (Rp)<input type="number" min={0} max={paid} step={1} required value={refundAmount}
              onChange={(event) => setRefund(Math.min(paid, Math.max(0, Math.trunc(event.target.valueAsNumber || 0))))} /></label>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <button type="button" className="btn s" onClick={() => setRefund(paid)}>Kembalikan semua</button>
              <button type="button" className="btn s" onClick={() => setRefund(Math.floor(paid / 2))}>Setengah</button>
              <button type="button" className="btn s" onClick={() => setRefund(0)}>Hangus semua</button>
              <span className="text-muted">Hangus {rp(paid - refundAmount)}</span>
            </div>
          </div>}
          <label className="md:col-span-2">Alasan pembatalan<textarea name="reason" required minLength={3} maxLength={400} /></label>
        </Form>}
      </div>}
    </QueryState>
  </Modal>;
}
