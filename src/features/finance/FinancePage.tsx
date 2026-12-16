'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Card, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { Attachments, uploadAttachment } from '@/components/Attachments';
import { ManualChargeDialog } from './ManualChargeDialog';
import { INVOICE_STATUS, INVOICE_TYPES, PAYMENT_METHODS, PAYMENT_STATUS } from './labels';


type Invoice = { id: string; number: string; type: string; description?: string | null; total: number; paidAmount: number; status: string; bookingId: string; booking: { code: string } };
type Payment = { id: string; amount: number; method: string; reference: string; proof: string; status: string; recordedBy: string; receiptNumber?: string | null; invoice: { number: string; bookingId: string } };
type Deposit = { id: string; amount: number; type: string; reason: string; status: string; booking: { code: string } };

export function FinancePage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const invoices = useList<Invoice>('/invoices');
  const payments = useList<Payment>('/payments');
  const [invoice, setInvoice] = useState<Invoice>();
  const [charging, setCharging] = useState(false);
  const [decision, setDecision] = useState<{ payment: Payment; action: 'verify' | 'reject' }>();
  const attempt = useRef<{ encoding: string; key: string } | undefined>(undefined);
  const record = useWrite(async ({ input, file }: { input: Record<string, unknown>; file?: File }) => {
    const encoding = JSON.stringify(input);
    if (attempt.current?.encoding !== encoding) attempt.current = { encoding, key: crypto.randomUUID() };
    const { data } = await api<{ id: string }>('/payments', { method: 'POST', headers: { 'Idempotency-Key': attempt.current.key }, body: encoding });
    if (!file) return {};
    // Pembayaran sudah tersimpan; kegagalan upload bukti tidak membatalkannya (bukti bisa diunggah ulang dari detail booking).
    try { await uploadAttachment({ ownerType: 'PAYMENT', ownerId: data.id }, 'PROOF', file); return {}; }
    catch (error) { return { uploadError: (error as Error).message }; }
  }, ({ uploadError }: { uploadError?: string }) => {
    setInvoice(undefined);
    toast(uploadError ? `Pembayaran tercatat, tetapi bukti gagal diunggah (${uploadError}). Unggah ulang dari detail booking.` : 'Pembayaran tercatat', !!uploadError);
  });
  const review = useWrite((reason: string) => post(`/payments/${decision!.payment.id}/${decision!.action}`, { reason }), () => setDecision(undefined));
  return <>
    <PageHeader title="Pembayaran dan invoice" subtitle="Catat pembayaran manual dan tinjau verifikasinya."
      actions={can('penalty.create') && <button className="btn p" onClick={() => setCharging(true)}>Tagihan manual</button>} />
    <div className="space-y-4">
      <Card title="Invoice"><QueryState pending={invoices.result.isPending} error={invoices.result.error}>
        <DataTable rows={invoices.result.data?.data ?? []} columns={[
          { label: 'Invoice', render: (row) => <b>{row.number}</b> }, { label: 'Booking', render: (row) => <Link href={`/booking/${row.bookingId}`} className="underline-offset-2 hover:underline">{row.booking.code}</Link> },
          { label: 'Jenis', render: (row) => <div className="max-w-xs">{INVOICE_TYPES[row.type] ?? row.type}{row.description && <p className="text-xs text-muted" title={row.description}>{row.description}</p>}</div> }, { label: 'Total', render: (row) => rp(row.total) },
          { label: 'Sisa', render: (row) => rp(row.total - row.paidAmount) }, { label: 'Status', render: (row) => INVOICE_STATUS[row.status] ?? row.status },
          { label: 'Aksi', render: (row) => can('payment.record') && ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE'].includes(row.status) && <button className="btn s" onClick={() => { attempt.current = undefined; record.reset(); setInvoice(row); }}>Catat pembayaran</button> },
        ]} />
        {invoices.pages}
      </QueryState></Card>
      <Card title="Pembayaran tercatat"><QueryState pending={payments.result.isPending} error={payments.result.error}>
        <DataTable rows={payments.result.data?.data ?? []} columns={[
          { label: 'Invoice', render: (row) => <Link href={`/booking/${row.invoice.bookingId}`} className="underline-offset-2 hover:underline">{row.invoice.number}</Link> }, { label: 'Metode', render: (row) => PAYMENT_METHODS[row.method] ?? row.method },
          { label: 'Referensi', render: (row) => row.reference }, { label: 'Jumlah', render: (row) => rp(row.amount) },
          { label: 'Status', render: (row) => <>{PAYMENT_STATUS[row.status] ?? row.status}{row.receiptNumber && <p className="text-xs text-muted">{row.receiptNumber}</p>}</> },
          { label: 'Aksi', render: (row) => can('payment.verify') && row.status === 'PENDING_VERIFICATION' && <div className="flex flex-wrap gap-2">
            {(row.recordedBy !== user?.id || can('settings.manage')) && <button className="btn s" onClick={() => { review.reset(); setDecision({ payment: row, action: 'verify' }); }}>Verifikasi</button>}
            <button className="btn s d" onClick={() => { review.reset(); setDecision({ payment: row, action: 'reject' }); }}>Tolak</button>
          </div> },
        ]} />
        {payments.pages}
      </QueryState></Card>
    </div>
    {charging && <ManualChargeDialog onClose={() => setCharging(false)} />}
    <Modal open={!!invoice} title={invoice?.number} onClose={() => setInvoice(undefined)}>
      {invoice?.description && <p className="mb-3 text-sm text-muted">{invoice.description}</p>}
      {invoice && <Form onSubmit={(form) => {
        const file = form.get('proofFile');
        record.mutate({
          input: { invoiceId: invoice.id, amount: NumberField(form, 'amount'), method: Text(form, 'method'), reference: Text(form, 'reference'), proof: Text(form, 'proof') },
          file: file instanceof File && file.size > 0 ? file : undefined,
        });
      }} pending={record.isPending} error={record.error} action="Catat pembayaran">
        <label>Jumlah (Rp)<input name="amount" type="number" min={1} max={invoice.total - invoice.paidAmount} defaultValue={invoice.total - invoice.paidAmount} required /></label>
        <label>Metode<select name="method"><option value="BANK_TRANSFER">Transfer bank</option><option value="CASH">Tunai</option><option value="QRIS_STATIC">QRIS statis</option><option value="DEBIT_CARD">Kartu debit</option></select></label>
        <label>Nomor referensi<input name="reference" minLength={2} maxLength={120} required /></label>
        <label>Foto / PDF bukti (opsional)<input name="proofFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
        <label>Catatan bukti (opsional)<input name="proof" maxLength={300} placeholder="mis. transfer dari rekening a.n. penyewa" /></label>
      </Form>}
    </Modal>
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

export function DepositPage() {
  const { result, pages } = useList<Deposit>('/deposits');
  const [selection, setSelection] = useState<{ row: Deposit; action: 'approve' | 'reject' | 'mark-paid' }>();
  const update = useWrite((reason: string) => post(`/refunds/${selection!.row.id}/${selection!.action}`, { reason }), () => setSelection(undefined));
  const select = (row: Deposit, action: 'approve' | 'reject' | 'mark-paid') => { update.reset(); setSelection({ row, action }); };
  return <>
    <PageHeader title="Deposit dan denda" subtitle="Riwayat saldo deposit dan persetujuan refund." />
    <Card><QueryState pending={result.isPending} error={result.error}>
      <DataTable rows={result.data?.data ?? []} columns={[
        { label: 'Booking', render: (row) => <b>{row.booking.code}</b> },
        { label: 'Jenis', render: (row) => row.type }, { label: 'Jumlah', render: (row) => rp(row.amount) },
        { label: 'Keterangan', render: (row) => row.reason }, { label: 'Status', render: (row) => row.status },
        { label: 'Aksi', render: (row) => row.type === 'REFUND' && <div className="flex flex-wrap gap-2">
          {row.status === 'PENDING_APPROVAL' && <><button className="btn s" onClick={() => select(row, 'approve')}>Setujui</button><button className="btn s d" onClick={() => select(row, 'reject')}>Tolak</button></>}
          {row.status === 'APPROVED' && <button className="btn s" onClick={() => select(row, 'mark-paid')}>Tandai dibayar</button>}
        </div> },
      ]} />{pages}
    </QueryState></Card>
    <Modal open={!!selection} title={selection ? `Refund ${selection.row.booking.code}` : 'Refund'} onClose={() => setSelection(undefined)}>
      {selection && <Form error={update.error} pending={update.isPending} onSubmit={(form) => update.mutate(Text(form, 'reason'))}
        action={selection.action === 'approve' ? 'Setujui refund' : selection.action === 'reject' ? 'Tolak refund' : 'Tandai dibayar'}>
        <p>Jumlah refund {rp(selection.row.amount)}</p>
        {selection.action !== 'approve' && <label>{selection.action === 'mark-paid' ? 'Referensi pembayaran refund' : 'Alasan penolakan'}<textarea name="reason" required minLength={3} maxLength={300} /></label>}
      </Form>}
    </Modal>
  </>;
}
