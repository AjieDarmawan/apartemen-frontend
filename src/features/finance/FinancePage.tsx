'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CircleCheck, Hourglass, Send, Wallet } from 'lucide-react';
import { Card, Chip, Kpi, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { Attachments } from '@/components/Attachments';
import { AdjustDialog, type AdjustTarget } from '@/features/receivables/AdjustDialog';
import { ManualChargeDialog } from './ManualChargeDialog';
import { RefundDialog, type RefundTask } from './RefundDialog';
import { payableAmount, RecordPaymentDialog } from './RecordPaymentDialog';
import { VoidPaymentDialog, type VoidTarget } from './VoidPaymentDialog';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { DEPOSIT_STATUS, DEPOSIT_TYPES, FINANCE_COLORS, INVOICE_STATUS, INVOICE_TYPES, PAYMENT_METHODS, PAYMENT_STATUS } from './labels';

type Invoice = { id: string; number: string; type: string; description?: string | null; total: number; paidAmount: number; creditedAmount: number; status: string; dueDate: string; createdAt: string; bookingId: string; booking: { code: string } };
type Payment = { id: string; createdAt: string; amount: number; method: string; reference: string; proof: string; status: string; recordedBy: string; receiptNumber?: string | null; invoice: { number: string; bookingId: string } };
type Deposit = { id: string; bookingId: string; createdAt: string; amount: number; type: string; reason: string; status: string; method: string | null; reference: string | null; paidAt: string | null; booking: { code: string } };

/** Tanggal lokal perusahaan dari timestamp UTC. */
const dayIn = (timeZone = 'Asia/Jakarta') => (stamp: string) => new Date(stamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone });

export function FinancePage() {
  const { user, can } = useAuth();
  const day = dayIn(user?.company?.timezone);
  const linked = useSearchParams().get('q') ?? '';
  const invoiceFilters = useFilters({}, 'type', linked);
  const paymentFilters = useFilters({}, 'method', linked);
  const invoices = useList<Invoice>(`/invoices?${invoiceFilters.params}`);
  const payments = useList<Payment>(`/payments?${paymentFilters.params}`);
  const [invoice, setInvoice] = useState<Invoice>();
  const [adjusting, setAdjusting] = useState<AdjustTarget>();
  const [charging, setCharging] = useState(false);
  const [voiding, setVoiding] = useState<VoidTarget>();
  const [decision, setDecision] = useState<{ payment: Payment; action: 'verify' | 'reject' }>();
  const review = useWrite((reason: string) => post(`/payments/${decision!.payment.id}/${decision!.action}`, { reason }), () => setDecision(undefined));
  return <>
    <PageHeader title="Tagihan & pembayaran" subtitle="Catat uang yang diterima. Sisa tagihan langsung berkurang."
      actions={can('penalty.create') && <button className="btn p" onClick={() => setCharging(true)}>Tagihan manual</button>} />
    <div className="space-y-4">
      <Card title="Invoice"><ListFilters filters={invoiceFilters} search="No. invoice, booking, atau penyewa" status={INVOICE_STATUS} kind={{ label: 'Jenis', options: INVOICE_TYPES }} periodLabel="Tanggal terbit" />
        <QueryState pending={invoices.result.isPending} error={invoices.result.error}>
        <DataTable rows={invoices.result.data?.data ?? []} columns={[
          { label: 'Invoice', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">Terbit {day(row.createdAt)}</p></> }, { label: 'Booking', render: (row) => <Link href={`/booking/${row.bookingId}`} className="underline-offset-2 hover:underline">{row.booking.code}</Link> },
          { label: 'Jenis', render: (row) => <div className="max-w-xs">{INVOICE_TYPES[row.type] ?? row.type}{row.description && <p className="text-xs text-muted" title={row.description}>{row.description}</p>}</div> }, { label: 'Total', render: (row) => rp(row.total) },
          { label: 'Sisa', render: (row) => <>{rp(row.total - row.paidAmount - row.creditedAmount)}{row.creditedAmount > 0 && <p className="text-xs text-muted">dikurangi {rp(row.creditedAmount)}</p>}</> }, { label: 'Jatuh tempo', render: (row) => fd(row.dueDate.slice(0, 10), true) },
          { label: 'Status', render: (row) => <Chip color={FINANCE_COLORS[row.status] ?? '--gry'}>{INVOICE_STATUS[row.status] ?? row.status}</Chip> },
          { label: 'Aksi', render: (row) => payableAmount(row) > 0 && <div className="flex flex-wrap gap-2">{can('payment.record') && <button className="btn s p" onClick={() => setInvoice(row)}>Catat pembayaran</button>}{can('ar.adjust') && row.type !== 'DEPOSIT' && <button className="btn s" onClick={() => setAdjusting({ id: row.id, number: row.number, source: 'RENT', remaining: payableAmount(row) })}>Kurangi tagihan</button>}</div> },
        ]} />
        {invoices.pages}
      </QueryState></Card>
      <Card title="Pembayaran tercatat"><ListFilters filters={paymentFilters} search="Referensi, kwitansi, atau booking" status={PAYMENT_STATUS} kind={{ label: 'Metode', options: PAYMENT_METHODS }} periodLabel="Tanggal bayar" />
        <QueryState pending={payments.result.isPending} error={payments.result.error}>
        <DataTable rows={payments.result.data?.data ?? []} columns={[
          { label: 'Invoice', render: (row) => <Link href={`/booking/${row.invoice.bookingId}`} className="underline-offset-2 hover:underline">{row.invoice.number}</Link> }, { label: 'Tanggal', render: (row) => day(row.createdAt) }, { label: 'Metode', render: (row) => PAYMENT_METHODS[row.method] ?? row.method },
          { label: 'Referensi', render: (row) => row.reference }, { label: 'Jumlah', render: (row) => rp(row.amount) },
          { label: 'Status', render: (row) => <><Chip color={FINANCE_COLORS[row.status] ?? '--gry'}>{PAYMENT_STATUS[row.status] ?? row.status}</Chip>{row.receiptNumber && <p className="text-xs text-muted">{row.receiptNumber}</p>}</> },
          { label: 'Aksi', render: (row) => can('payment.verify') && row.status === 'VERIFIED' ? <button className="btn s d" onClick={() => setVoiding({ id: row.id, amount: row.amount, receiptNumber: row.receiptNumber, invoiceNumber: row.invoice.number })}>Batalkan</button>
            : can('payment.verify') && row.status === 'PENDING_VERIFICATION' && <div className="flex flex-wrap gap-2">
            {(row.recordedBy !== user?.id || Boolean(payments.result.data?.meta?.selfVerify)) && <button className="btn s" onClick={() => { review.reset(); setDecision({ payment: row, action: 'verify' }); }}>Verifikasi</button>}
            <button className="btn s d" onClick={() => { review.reset(); setDecision({ payment: row, action: 'reject' }); }}>Tolak</button>
          </div> },
        ]} />
        {payments.pages}
      </QueryState></Card>
    </div>
    {adjusting && <AdjustDialog target={adjusting} onClose={() => setAdjusting(undefined)} />}
    {charging && <ManualChargeDialog onClose={() => setCharging(false)} />}
    {voiding && <VoidPaymentDialog payment={voiding} onClose={() => setVoiding(undefined)} />}
    {invoice && <RecordPaymentDialog invoices={[invoice]} onClose={() => setInvoice(undefined)} />}
    <Modal open={!!decision} title={decision?.action === 'verify' ? 'Verifikasi pembayaran' : 'Tolak pembayaran'} onClose={() => setDecision(undefined)}>
      {/* Di luar <form>: tombol lampiran tidak boleh ikut mengirim keputusan. */}
      {decision && <div className="mb-4"><Attachments ownerType="PAYMENT" ownerId={decision.payment.id} readOnly /></div>}
      {decision && <Form onSubmit={(form) => review.mutate(Text(form, 'reason'))} pending={review.isPending} error={review.error} action={decision.action === 'verify' ? 'Verifikasi' : 'Tolak'}>
        <p className="md:col-span-2">Referensi {decision.payment.reference} · {rp(decision.payment.amount)}{decision.payment.proof && <><br />Catatan bukti: {decision.payment.proof}</>}</p>
        {decision.action === 'reject' && <label>Alasan<textarea name="reason" minLength={3} maxLength={300} required /></label>}
      </Form>}
    </Modal>
  </>;
}

interface DepositSummary { held: number; refunded: { count: number; amount: number }; deducted: { amount: number }; waiting: { count: number; amount: number }; approved: { count: number; amount: number } }

export function DepositPage() {
  const { user } = useAuth();
  const day = dayIn(user?.company?.timezone);
  const filters = useFilters({}, 'type', useSearchParams().get('q') ?? '');
  const { result, pages } = useList<Deposit>(`/deposits?${filters.params}`);
  const summary = useResource<DepositSummary>('/deposits/summary').data;
  const [task, setTask] = useState<RefundTask>();
  const open = (row: Deposit, action: 'approve' | 'reject' | 'mark-paid') => setTask({ action, id: row.id, amount: row.amount, code: row.booking.code });
  return <>
    <PageHeader title="Deposit & denda" subtitle="Deposit yang dipegang, potongan, dan pengembaliannya ke penyewa." />
    {summary && <div className="mb-4"><div className="kpis report-kpis">
      <Kpi label="Deposit masih dipegang" value={rp(summary.held)} sub="titipan penyewa" icon={Wallet} />
      <Kpi label="Menunggu persetujuan" value={rp(summary.waiting.amount)} sub={`${summary.waiting.count} pengembalian`} color="--amb" icon={Hourglass} />
      <Kpi label="Disetujui, belum dibayar" value={rp(summary.approved.amount)} sub={`${summary.approved.count} pengembalian`} color="--blu" icon={Send} />
      <Kpi label="Sudah dikembalikan" value={rp(summary.refunded.amount)} sub={`dipotong ${rp(summary.deducted.amount)}`} color="--grn" icon={CircleCheck} />
    </div></div>}
    <Card><ListFilters filters={filters} search="Kode booking" status={DEPOSIT_STATUS} kind={{ label: 'Jenis', options: DEPOSIT_TYPES }} />
      <QueryState pending={result.isPending} error={result.error}>
      <DataTable rows={result.data?.data ?? []} columns={[
        { label: 'Booking', render: (row) => <Link href={`/booking/${row.bookingId}`} className="font-bold underline-offset-2 hover:underline">{row.booking.code}</Link> },
        { label: 'Tanggal', render: (row) => day(row.createdAt) },
        { label: 'Jenis', render: (row) => DEPOSIT_TYPES[row.type] ?? row.type }, { label: 'Jumlah', render: (row) => rp(row.amount) },
        { label: 'Keterangan', render: (row) => <>{row.reason}{row.paidAt && <p className="text-xs text-muted">{day(row.paidAt)} · {PAYMENT_METHODS[row.method ?? ''] ?? row.method} · {row.reference}</p>}</> },
        { label: 'Status', render: (row) => <Chip color={FINANCE_COLORS[row.status] ?? '--gry'}>{DEPOSIT_STATUS[row.status] ?? row.status}</Chip> },
        { label: 'Aksi', render: (row) => row.type === 'REFUND' && <div className="flex flex-wrap gap-2">
          {row.status === 'PENDING_APPROVAL' && <><button className="btn s p" onClick={() => open(row, 'approve')}>Setujui</button><button className="btn s d" onClick={() => open(row, 'reject')}>Tolak</button></>}
          {row.status === 'APPROVED' && <button className="btn s p" onClick={() => open(row, 'mark-paid')}>Catat sudah dibayar</button>}
        </div> },
      ]} />{pages}
    </QueryState></Card>
    {task && <RefundDialog task={task} onClose={() => setTask(undefined)} />}
  </>;
}
