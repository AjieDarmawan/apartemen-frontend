'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarClock, CalendarPlus, Check, FileText, KeyRound, LogOut, Paperclip, Printer, Receipt, Send, Wallet } from 'lucide-react';
import { Attachments } from '@/components/Attachments';
import { Card, Chip, Empty, ErrorState, PageHeader, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { CHARGEABLE_STATUSES, ManualChargeDialog } from '@/features/finance/ManualChargeDialog';
import { payableAmount, RecordPaymentDialog } from '@/features/finance/RecordPaymentDialog';
import { RefundDialog, type RefundTask } from '@/features/finance/RefundDialog';
import { VoidPaymentDialog, type VoidTarget } from '@/features/finance/VoidPaymentDialog';
import { DEPOSIT_STATUS, DEPOSIT_TYPES, INVOICE_STATUS, INVOICE_TYPES, PAYMENT_METHODS, PAYMENT_STATUS } from '@/features/finance/labels';
import { docDate, fileTitle, InvoiceDocument, ReceiptDocument, RefundDocument, ThermalReceipt } from '@/features/print/documents';
import { usePrint, type Paper } from '@/features/print/usePrint';
import { CancelBookingDialog } from './CancelBookingDialog';
import { ContractDialog } from './ContractDialog';
import { ExtendDialog, EXTENDABLE_STATUSES } from './ExtendDialog';
import { RescheduleDialog, RESCHEDULABLE_STATUSES } from './RescheduleDialog';
import { BOOKING_STATUS, RENT_UNITS, rentName, type BookingDetail, type DepositEntry, type DetailInvoice, type DetailPayment, type StayRecord } from './types';

const CONDITION: Record<string, string> = { GOOD: 'Baik', DAMAGED: 'Rusak', MISSING: 'Hilang' };
const CONTRACT_STATUS: Record<string, string> = { DRAFT: 'Draft', SIGNED: 'Ditandatangani', VOID: 'Dibatalkan' };

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
    {rows.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => <div className="contents" key={label}><dt className="text-muted">{label}</dt><dd className="m-0 font-medium">{value}</dd></div>)}
  </dl>;
}

export function BookingDetailPage({ id }: { id: string }) {
  const { can, user } = useAuth();
  const timeZone = user?.company?.timezone ?? 'Asia/Jakarta';
  const query = useResource<BookingDetail>(`/bookings/${id}`);
  const booking = query.data;
  const [contract, setContract] = useState(false);
  const [charge, setCharge] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [extending, setExtending] = useState(false);
  const [paying, setPaying] = useState<DetailInvoice[]>();
  const [refund, setRefund] = useState<RefundTask>();
  const [voiding, setVoiding] = useState<VoidTarget>();
  const [rescheduling, setRescheduling] = useState(false);
  const { print, printing, portal } = usePrint();
  const payable = can('payment.record') ? (booking?.invoices ?? []).filter((invoice) => payableAmount(invoice) > 0) : [];

  // Ambil ulang sebelum mencetak: URL logo perusahaan hanya berlaku beberapa menit, dan status bayar bisa berubah.
  const fresh = async () => (await query.refetch()).data ?? booking;
  const printInvoice = async (invoice: DetailInvoice) => {
    const current = await fresh();
    const latest = current?.invoices?.find((row) => row.id === invoice.id) ?? invoice;
    if (current) print(<InvoiceDocument booking={current} invoice={latest} timeZone={timeZone} />, 'A4', fileTitle(invoice.number));
  };
  const printReceipt = async (invoice: DetailInvoice, payment: DetailPayment, paper: Paper) => {
    const current = await fresh();
    if (!current) return;
    print(paper === 'THERMAL'
      ? <ThermalReceipt booking={current} invoice={invoice} payment={payment} timeZone={timeZone} />
      : <ReceiptDocument booking={current} invoice={invoice} payment={payment} timeZone={timeZone} />, paper, fileTitle(payment.receiptNumber ?? invoice.number));
  };

  const printRefund = async (entry: DepositEntry) => {
    const current = await fresh();
    if (current) print(<RefundDocument booking={current} entry={entry} timeZone={timeZone} />, 'A5', fileTitle(`Pengembalian deposit ${current.code}`));
  };

  return <>
    <PageHeader
      title={booking ? <span className="flex flex-wrap items-center gap-3">{booking.code}<Chip color="--pri">{BOOKING_STATUS[booking.status] ?? booking.status}</Chip></span> : 'Detail booking'}
      subtitle={booking && `${booking.guest.fullName} · Unit ${booking.unit.number} · ${fd(booking.startDate, true)} – ${fd(booking.endDate, true)}`}
      actions={<>
        <Link href="/booking" className="btn"><ArrowLeft size={16} />Kembali</Link>
        {booking && <button className="btn" onClick={() => setContract(true)}><FileText size={16} />Kontrak</button>}
        {booking && can('booking.update') && RESCHEDULABLE_STATUSES.includes(booking.status) && booking.extensions.length === 0 && <button className="btn" onClick={() => setRescheduling(true)}><CalendarClock size={16} />Ubah jadwal</button>}
        {booking && can('booking.update') && EXTENDABLE_STATUSES.includes(booking.status) && <button className="btn p" onClick={() => setExtending(true)}><CalendarPlus size={16} />Perpanjang</button>}
        {booking && can('penalty.create') && (CHARGEABLE_STATUSES as readonly string[]).includes(booking.status) && <button className="btn" onClick={() => setCharge(true)}>Denda / biaya</button>}
        {booking && can('booking.cancel') && ['DRAFT', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED'].includes(booking.status) && <button className="btn d" onClick={() => setCancelling(true)}>Batalkan</button>}
      </>} />
    <QueryState pending={query.isPending} error={query.error}>
      {booking && <div className="space-y-4">
        <NextStep booking={booking} timeZone={timeZone} payable={payable.reduce((sum, invoice) => sum + payableAmount(invoice), 0)} onPay={() => setPaying(payable)} onRefund={setRefund} />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Sewa">
            <Facts rows={[
              ['Properti', booking.unit.floor.tower.property.name],
              ['Unit', `${booking.unit.number} · ${booking.unit.unitType.name}`],
              ['Lokasi', `${booking.unit.floor.tower.name}, ${booking.unit.floor.label}`],
              ['Jenis sewa', `${rentName(booking)} · ${booking.quantity} ${RENT_UNITS[booking.rentType] ?? ''}`],
              ['Periode', `${fd(booking.startDate, true)} – ${fd(booking.endDate, true)}`],
              ['Penghuni', `${booking.occupantsCount} orang`],
              ['Kontrak', booking.contract ? `${CONTRACT_STATUS[booking.contract.status] ?? booking.contract.status}${booking.contract.signedBy ? ` · ${booking.contract.signedBy}` : ''}` : 'Belum dibuat'],
              ['Dibuat', `${docDate(booking.createdAt, timeZone, true)}${booking.createdBy && booking.users[booking.createdBy] ? ` · ${booking.users[booking.createdBy]}` : ''}`],
              ['Catatan', booking.notes],
            ]} />
          </Card>
          <Card title="Penyewa" actions={<Link href="/penyewa" className="btn s">Data penyewa</Link>}>
            <Facts rows={[
              ['Nama', booking.guest.fullName],
              ['Telepon', booking.guest.phone],
              ['Email', booking.guest.email],
              ['Identitas', booking.guest.idNumberLast4 && `${booking.guest.idType} ••••${booking.guest.idNumberLast4}`],
              ['Alamat', booking.guest.address],
            ]} />
            <div className="mt-4 border-t border-line pt-4"><Attachments ownerType="GUEST" ownerId={booking.guest.id} /></div>
          </Card>
          <Card title="Rincian biaya">
            <dl className="grid grid-cols-[1fr_auto] gap-2 text-sm">
              <dt>Sewa</dt><dd className="m-0 text-right">{rp(booking.subtotal)}</dd>
              {booking.discount > 0 && <><dt>Diskon</dt><dd className="m-0 text-right">− {rp(booking.discount)}</dd></>}
              {booking.additionalCharges > 0 && <><dt>Biaya tambahan</dt><dd className="m-0 text-right">{rp(booking.additionalCharges)}</dd></>}
              <dt>Deposit</dt><dd className="m-0 text-right">{rp(booking.depositAmount)}</dd>
              <dt className="font-bold">Total booking</dt><dd className="m-0 text-right font-bold">{rp(booking.total)}</dd>
              {booking.downPaymentAmount > 0 && <><dt>DP minimal</dt><dd className="m-0 text-right">{rp(booking.downPaymentAmount)}</dd></>}
              <dt>Terbayar (sewa + deposit)</dt><dd className="m-0 text-right">{rp(booking.paymentTerms.rentDepositPaid)}</dd>
            </dl>
            <PaymentProgress booking={booking} />
          </Card>
        </div>

        <Card title="Tagihan dan pembayaran" subtitle="Cetak invoice, atau kwitansi untuk pembayaran yang sudah diterima."
          actions={payable.length > 1 && <button className="btn p" onClick={() => setPaying(payable)}><Wallet size={16} />Bayar semua</button>}>
          {booking.invoices === null ? <Empty>Anda tidak memiliki akses melihat tagihan.</Empty>
            : booking.invoices.length === 0 ? <Empty>Belum ada invoice untuk booking ini.</Empty>
            : <div className="space-y-4">{booking.invoices.map((invoice) => <InvoiceBlock key={invoice.id} invoice={invoice} timeZone={timeZone} users={booking.users} busy={printing}
              onPay={payable.includes(invoice) ? () => setPaying([invoice]) : undefined}
              onVoid={can('payment.verify') && !['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(booking.status) ? (payment) => setVoiding({ ...payment, invoiceNumber: invoice.number }) : undefined}
              onPrintInvoice={() => void printInvoice(invoice)} onPrintReceipt={(payment, paper) => void printReceipt(invoice, payment, paper)} />)}</div>}
        </Card>

        {booking.extensions.length > 0 && <Card title="Riwayat perpanjangan">
          <ul className="divide-y divide-line text-sm">
            {booking.extensions.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                <b>{docDate(row.fromDate, timeZone)} – {docDate(row.toDate, timeZone)}</b> · {row.quantity} {RENT_UNITS[booking.rentType] ?? ''}
                {row.discount > 0 && ` · diskon ${rp(row.discount)}`}<br />
                <span className="text-muted">{docDate(row.createdAt, timeZone, true)}{booking.users[row.createdBy] && ` · ${booking.users[row.createdBy]}`}{row.notes && ` · ${row.notes}`}</span>
              </span>
              <b>{rp(row.total)}</b>
            </li>)}
          </ul>
        </Card>}

        <div className="grid gap-4 lg:grid-cols-2">
          {booking.deposits && <Card title="Deposit" actions={<span className="text-sm">Saldo <b>{rp(booking.deposits.balance)}</b></span>}>
            {booking.deposits.entries.length === 0 ? <Empty>Belum ada mutasi deposit.</Empty> : <ul className="divide-y divide-line text-sm">
              {booking.deposits.entries.map((entry) => <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><b>{DEPOSIT_TYPES[entry.type] ?? entry.type}</b> · {entry.reason}<br /><span className="text-muted">{docDate(entry.createdAt, timeZone, true)} · {DEPOSIT_STATUS[entry.status] ?? entry.status}
                  {entry.paidAt && <><br />Dibayar {docDate(entry.paidAt, timeZone, true)} · {PAYMENT_METHODS[entry.method ?? ''] ?? entry.method} · {entry.reference}{entry.paidBy && booking.users[entry.paidBy] && ` · ${booking.users[entry.paidBy]}`}</>}</span></span>
                <span className="flex flex-wrap items-center gap-2">
                  <b className={['REJECTED', 'VOIDED'].includes(entry.status) ? 'line-through' : ''}>{entry.type === 'RECEIVED' ? '+' : '−'} {rp(entry.amount)}</b>
                  {entry.type === 'REFUND' && entry.status === 'PAID' && <button className="btn s" disabled={printing} onClick={() => void printRefund(entry)}><Printer size={15} />Bukti</button>}
                </span>
              </li>)}
            </ul>}
            {booking.deposits.balance > 0 && ['CONFIRMED', 'CHECKED_IN'].includes(booking.status) && <p className="mt-3 text-sm text-muted">Saat check-out, denda dipotong dari deposit dan sisanya dikembalikan ke penyewa.</p>}
          </Card>}
          <Card title="Check-in dan check-out">
            {booking.stays.length === 0 ? <Empty>Belum ada proses check-in.</Empty>
              : <div className="space-y-4">{booking.stays.map((stay) => <StayBlock key={stay.id} stay={stay} actor={booking.users[stay.actorId]} timeZone={timeZone} />)}</div>}
          </Card>
        </div>
      </div>}
    </QueryState>
    {booking && contract && <ContractDialog booking={booking} onClose={() => setContract(false)} />}
    {booking && charge && <ManualChargeDialog booking={booking} onClose={() => setCharge(false)} />}
    {paying && <RecordPaymentDialog invoices={paying} onClose={() => setPaying(undefined)} />}
    {refund && <RefundDialog task={refund} onClose={() => setRefund(undefined)} />}
    {booking && extending && <ExtendDialog booking={booking} onClose={() => setExtending(false)} />}
    {voiding && <VoidPaymentDialog payment={voiding} onClose={() => setVoiding(undefined)} />}
    {booking && rescheduling && <RescheduleDialog booking={booking} today={todayIn(timeZone)} onClose={() => setRescheduling(false)} />}
    {booking && cancelling && <CancelBookingDialog booking={booking} onClose={() => setCancelling(false)} />}
    {portal}
  </>;
}

/** Satu petunjuk langkah berikutnya, supaya petugas tidak perlu menebak setelah booking dibuat. */
function NextStep({ booking, timeZone, payable, onPay, onRefund }: { booking: BookingDetail; timeZone: string; payable: number; onPay: () => void; onRefund: (task: RefundTask) => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const move = useWrite((mode: 'submit' | 'approve') => api<{ status: string }>(`/bookings/${booking.id}/${mode}`, {
    method: 'POST', headers: { 'If-Match': String(booking.version) }, body: JSON.stringify({}),
  }), ({ data }) => toast(data.status === 'PENDING' ? 'Booking diajukan, menunggu persetujuan diskon' : data.status === 'CONFIRMED' ? 'Booking terkonfirmasi' : 'Tagihan sudah terbit'));
  const today = todayIn(timeZone);
  const ends = booking.endDate.slice(0, 10);
  const pending = booking.paymentTerms.pendingPayments > 0;
  const started = booking.startDate.slice(0, 10) <= today;
  const step: { title: string; text: string; action?: ReactNode } | undefined = booking.status === 'DRAFT' ? {
      title: 'Ajukan booking ini', text: 'Masih draft, jadi unitnya belum ditahan. Setelah diajukan, unit ditahan dan tagihannya terbit.',
      action: can('booking.update') && <button className="btn p" disabled={move.isPending} onClick={() => move.mutate('submit')}><Send size={16} />Ajukan booking</button>,
    }
    : booking.status === 'PENDING' ? {
      title: `Menunggu persetujuan diskon ${rp(booking.discount)}`,
      text: `${can('booking.discount') ? 'Tagihan terbit setelah Anda setujui. Kalau tidak setuju, batalkan booking ini.' : 'Atasan sudah dikabari. Tagihan terbit setelah diskonnya disetujui.'}${booking.holdExpiresAt ? ` Unit ditahan sampai ${docDate(booking.holdExpiresAt, timeZone, true)}.` : ''}`,
      action: can('booking.discount') && <button className="btn p" disabled={move.isPending} onClick={() => move.mutate('approve')}><Check size={16} />Setujui diskon</button>,
    }
    : booking.status === 'AWAITING_PAYMENT' && payable > 0 ? {
      title: `Terima pembayaran ${rp(payable)}`,
      text: `${pending ? 'Sebagian pembayaran menunggu verifikasi. ' : ''}${booking.holdExpiresAt ? `Unit ditahan sampai ${docDate(booking.holdExpiresAt, timeZone, true)}.` : ''}`,
      action: can('payment.record') && <button className="btn p" onClick={onPay}><Wallet size={16} />Bayar sekarang</button>,
    }
    : booking.status === 'AWAITING_PAYMENT' && pending ? {
      title: 'Menunggu verifikasi pembayaran', text: 'Petugas lain memeriksa pembayaran ini. Setelah terverifikasi, kwitansi bisa dicetak.',
      action: can('payment.verify') && <Link className="btn p" href={`/pembayaran?q=${encodeURIComponent(booking.code)}`}>Buka verifikasi</Link>,
    }
    : booking.status === 'CONFIRMED' && started ? {
      title: 'Siap check-in', text: 'Pembayaran sudah memenuhi syarat booking.',
      action: can('checkin.process') && <Link className="btn p" href={`/check-in?q=${encodeURIComponent(booking.code)}`}><KeyRound size={16} />Proses check-in</Link>,
    }
    : booking.status === 'CHECKED_IN' && ends <= today ? {
      title: ends < today ? 'Sewa sudah lewat, belum check-out' : 'Sewa berakhir hari ini',
      text: 'Proses check-out, atau klik Perpanjang kalau penyewa masih mau tinggal.',
      action: can('checkout.process') && <Link className="btn p" href={`/check-out?q=${encodeURIComponent(booking.code)}`}><LogOut size={16} />Proses check-out</Link>,
    } : depositStep(booking, payable, onPay, onRefund);
  if (!step) return null;
  return <section className="next-step" aria-label="Langkah berikutnya">
    <div><small>Langkah berikutnya</small><b>{step.title}</b>{step.text && <p>{step.text}</p>}</div>{step.action}
    {move.error && <div className="w-full"><ErrorState error={move.error} /></div>}
  </section>;
}

/** Setelah sewa berakhir: lunasi denda, lalu kembalikan deposit sampai saldonya nol. */
function depositStep(booking: BookingDetail, payable: number, onPay: () => void, onRefund: (task: RefundTask) => void): { title: string; text: string; action?: ReactNode } | undefined {
  if (!['CHECKED_OUT', 'CANCELLED', 'EXPIRED'].includes(booking.status)) return undefined;
  const { deposits, code } = booking;
  const entry = deposits?.entries.find((row) => row.type === 'REFUND' && ['PENDING_APPROVAL', 'APPROVED'].includes(row.status));
  if (entry?.status === 'PENDING_APPROVAL') return {
    title: `Kembalikan deposit ${rp(entry.amount)}`, text: 'Pengembalian ini menunggu persetujuan.',
    action: <span className="flex flex-wrap gap-2">
      <button className="btn" onClick={() => onRefund({ action: 'reject', id: entry.id, amount: entry.amount, code })}>Tolak</button>
      <button className="btn p" onClick={() => onRefund({ action: 'approve', id: entry.id, amount: entry.amount, code })}>Setujui</button>
    </span>,
  };
  if (entry) return {
    title: `Bayar deposit ${rp(entry.amount)} ke penyewa`, text: 'Sudah disetujui. Transfer atau serahkan uangnya, lalu catat di sini.',
    action: <button className="btn p" onClick={() => onRefund({ action: 'mark-paid', id: entry.id, amount: entry.amount, code })}>Catat sudah dibayar</button>,
  };
  if (deposits && deposits.balance > 0) return {
    title: `Deposit ${rp(deposits.balance)} belum dikembalikan`, text: 'Ajukan pengembaliannya, dikurangi potongan bila ada.',
    action: <button className="btn p" onClick={() => onRefund({ action: 'request', bookingId: booking.id, balance: deposits.balance, code })}>Ajukan pengembalian</button>,
  };
  if (booking.status !== 'CHECKED_OUT') return undefined;
  if (payable > 0) return { title: `Terima pembayaran ${rp(payable)}`, text: 'Masih ada tagihan setelah check-out.', action: <button className="btn p" onClick={onPay}><Wallet size={16} />Bayar sekarang</button> };
  return { title: 'Menunggu penyelesaian', text: deposits ? 'Pembayaran terakhir menunggu verifikasi.' : 'Sisa deposit atau tagihan sedang diproses bagian keuangan.' };
}

/** Progres pembayaran sewa + deposit terhadap DP dan pelunasan. */
function PaymentProgress({ booking }: { booking: BookingDetail }) {
  const { rentDepositPaid: paid, rentDepositTotal: total, downPayment } = booking.paymentTerms;
  if (!total || ['CANCELLED', 'EXPIRED', 'DRAFT'].includes(booking.status)) return null;
  const percent = Math.min(100, Math.round((paid / total) * 100));
  const message = paid >= total ? 'Lunas'
    : downPayment > 0 && paid >= downPayment ? `DP terpenuhi · sisa ${rp(total - paid)}`
    : downPayment > 0 ? `Kurang ${rp(downPayment - paid)} untuk DP`
    : `Kurang ${rp(total - paid)} untuk pelunasan`;
  return <div className="mt-4 space-y-1">
    <div className="bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progres pembayaran"><i style={{ width: `${percent}%` }} /></div>
    <p className="text-sm text-muted">{message}{booking.paymentTerms.checkinRule === 'DOWN_PAYMENT' && paid < total && paid >= downPayment && downPayment > 0 ? ' · boleh check-in' : ''}</p>
  </div>;
}

function InvoiceBlock({ invoice, timeZone, users, busy, onPay, onVoid, onPrintInvoice, onPrintReceipt }: {
  invoice: DetailInvoice; timeZone: string; users: Record<string, string>; busy: boolean;
  onPay?: () => void; onVoid?: (payment: DetailPayment) => void; onPrintInvoice: () => void; onPrintReceipt: (payment: DetailPayment, paper: Paper) => void;
}) {
  const [proofFor, setProofFor] = useState<string>();
  return <section className="rounded-panel border border-line p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="font-bold">{invoice.number} · {INVOICE_TYPES[invoice.type] ?? invoice.type}</p>
        {invoice.description && <p className="text-sm text-muted">{invoice.description}</p>}
        <p className="text-sm text-muted">Jatuh tempo {docDate(invoice.dueDate, timeZone)} · {INVOICE_STATUS[invoice.status] ?? invoice.status}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-right text-sm">{rp(invoice.total)}<br /><span className="text-muted">sisa {rp(invoice.total - invoice.paidAmount)}</span></span>
        {onPay && <button className="btn s p" onClick={onPay}><Wallet size={15} />Bayar</button>}
        <button className="btn s" disabled={busy} onClick={onPrintInvoice}><Printer size={15} />Cetak invoice</button>
      </div>
    </div>
    {invoice.payments.length > 0 && <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
      {invoice.payments.map((payment) => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span>
          <b className={payment.status === 'VOIDED' ? 'line-through' : ''}>{rp(payment.amount)}</b> · {PAYMENT_METHODS[payment.method] ?? payment.method} · ref. {payment.reference}<br />
          <span className="text-muted">
            {PAYMENT_STATUS[payment.status] ?? payment.status}
            {payment.receiptNumber && ` · ${payment.receiptNumber}`}
            {payment.verifiedAt && ` · ${docDate(payment.verifiedAt, timeZone, true)}`}
            {payment.verifiedBy && users[payment.verifiedBy] && ` · ${users[payment.verifiedBy]}`}
            {['REJECTED', 'VOIDED'].includes(payment.status) && payment.reason && ` · ${payment.reason}`}
          </span>
        </span>
        <span className="flex flex-wrap gap-2">
          <button type="button" className="btn s" aria-expanded={proofFor === payment.id} onClick={() => setProofFor(proofFor === payment.id ? undefined : payment.id)}><Paperclip size={15} />Bukti</button>
          {payment.status === 'VERIFIED' && <>
            <button className="btn s" disabled={busy} onClick={() => onPrintReceipt(payment, 'A5')}><Receipt size={15} />Kwitansi</button>
            <button className="btn s" disabled={busy} onClick={() => onPrintReceipt(payment, 'THERMAL')} title="Struk printer thermal 80mm">Struk 80mm</button>
            {onVoid && <button className="btn s d" onClick={() => onVoid(payment)} title="Koreksi pembayaran yang salah catat">Batalkan</button>}
          </>}
        </span>
        {proofFor === payment.id && <div className="w-full rounded-panel bg-canvas p-3">
          {/* Setelah pembayaran sah, bukti masih bisa ditambah tetapi yang lama tidak bisa dihapus. */}
          <Attachments ownerType="PAYMENT" ownerId={payment.id} readOnly={['REJECTED', 'VOIDED'].includes(payment.status)} addOnly={payment.status === 'VERIFIED'} />
        </div>}
      </li>)}
    </ul>}
  </section>;
}

function StayBlock({ stay, actor, timeZone }: { stay: StayRecord; actor?: string; timeZone: string }) {
  const { details } = stay;
  const out = stay.type === 'CHECKOUT';
  return <section className="text-sm">
    <p className="font-bold">{out ? 'Check-out' : 'Check-in'} · {docDate(stay.createdAt, timeZone, true)}{actor && <span className="font-normal text-muted"> · {actor}</span>}</p>
    <p className="text-muted">
      {out ? [details.keysReturned ? 'Kunci kembali' : 'Kunci belum kembali', details.cardReturned ? 'Kartu kembali' : 'Kartu belum kembali',
        details.lateHours ? `Terlambat ${details.lateHours} jam` : null, details.cleaning ? `Biaya kebersihan ${rp(details.cleaning)}` : null].filter(Boolean).join(' · ')
        : [`${details.keysCount ?? 0} kunci`, details.accessCard && `Kartu ${details.accessCard}`, details.identityVerified && 'Identitas terverifikasi'].filter(Boolean).join(' · ')}
    </p>
    {details.items && details.items.length > 0 && <ul className="mt-1 list-disc pl-5">
      {details.items.map((item, index) => <li key={index}>{item.name} — {CONDITION[item.condition] ?? item.condition}{out && item.condition !== 'GOOD' && item.charge > 0 && ` (${rp(item.charge)})`}</li>)}
    </ul>}
    {out && <p className="mt-1">Denda {rp(details.penalty ?? 0)} · dipotong deposit {rp(details.deduction ?? 0)} · dikembalikan {rp(details.refund ?? 0)}</p>}
    <div className="mt-2"><Attachments ownerType="STAY" ownerId={stay.id} addOnly /></div>
  </section>;
}
