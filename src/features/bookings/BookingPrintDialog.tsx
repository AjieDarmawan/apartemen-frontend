'use client';

import { createPortal } from 'react-dom';
import { Building2, Printer } from 'lucide-react';
import { Modal } from '@/components/ui';
import { fd, rp } from '@/lib/format';
import type { Booking } from './types';

interface SlipProps {
  booking: Booking;
  company?: string;
  status: string;
}

function BookingSlip({ booking, company, status }: SlipProps) {
  return <article className="booking-slip">
    <header>
      <span className="slip-brand"><Building2 size={19} aria-hidden />{company || 'PropertyOS'}</span>
      <div className="slip-title"><h2>Bukti booking</h2><strong>{booking.code}</strong></div>
    </header>
    <dl>
      <div><dt>Penyewa</dt><dd>{booking.guest.fullName}</dd></div>
      <div><dt>Unit</dt><dd>{booking.unit.number}</dd></div>
      <div><dt>Check-in</dt><dd>{fd(booking.startDate, true)}</dd></div>
      <div><dt>Check-out</dt><dd>{fd(booking.endDate, true)}</dd></div>
    </dl>
    <div className="slip-status"><span>Status booking</span><b>{status}</b></div>
    <div className="booking-slip-total"><span>Total booking</span><strong>{rp(booking.total)}</strong></div>
    <p className="booking-slip-note">Ringkasan reservasi. Status pembayaran mengikuti tagihan.</p>
  </article>;
}

export function BookingPrintDialog({ onClose, ...slip }: SlipProps & { onClose: () => void }) {
  return <>
    <Modal open title="Pratinjau cetak" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Tutup</button>
        <button className="btn p" onClick={() => window.print()}><Printer size={17} aria-hidden /> Cetak booking</button></>}>
      <BookingSlip {...slip} />
    </Modal>
    {createPortal(<div className="print-booking" aria-hidden="true"><BookingSlip {...slip} /></div>, document.body)}
  </>;
}
