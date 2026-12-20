'use client';

import { useRef, useState } from 'react';
import { Modal, useToast } from '@/components/ui';
import { Form, Text, useWrite } from '@/components/Workspace';
import { uploadAttachment } from '@/components/Attachments';
import { api } from '@/lib/api';
import { rp } from '@/lib/format';
import { INVOICE_TYPES } from './labels';
import { useReceiveMethods } from './useStaffSettings';

export interface PayableInvoice {
  id: string; number: string; type: string; description?: string | null; status: string; total: number; paidAmount: number; creditedAmount: number;
  payments?: { amount: number; status: string }[];
}

/** Sisa yang masih bisa dicatat: pembayaran yang menunggu verifikasi sudah dihitung. 0 bila invoice tidak menerima pembayaran. */
export const payableAmount = (invoice: PayableInvoice) => ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status)
  ? invoice.total - invoice.paidAmount - invoice.creditedAmount - (invoice.payments ?? []).reduce((sum, row) => sum + (row.status === 'PENDING_VERIFICATION' ? row.amount : 0), 0)
  : 0;

const REFERENCE_HINT: Record<string, string> = {
  BANK_TRANSFER: 'Kosongkan untuk nomor otomatis, atau isi berita transfer',
  CASH: 'Kosongkan untuk nomor otomatis',
  QRIS_STATIC: 'Kosongkan untuk nomor otomatis, atau isi ID transaksi QRIS',
  DEBIT_CARD: 'Kosongkan untuk nomor otomatis, atau isi nomor approval EDC',
};

/** Catat satu penerimaan uang untuk satu atau beberapa invoice dari booking yang sama (mis. sewa + deposit). */
export function RecordPaymentDialog({ invoices, onClose }: { invoices: PayableInvoice[]; onClose: () => void }) {
  const toast = useToast();
  const [picked, setMethod] = useState('BANK_TRANSFER');
  const { methods, method } = useReceiveMethods(picked);
  const [amounts, setAmounts] = useState<Record<string, number>>(() => Object.fromEntries(invoices.map((row) => [row.id, payableAmount(row)])));
  const attempt = useRef<{ encoding: string; key: string } | undefined>(undefined);
  const items = invoices.filter((row) => row.id in amounts).map((row) => ({ invoiceId: row.id, amount: amounts[row.id]! }));
  const total = items.reduce((sum, row) => sum + (row.amount || 0), 0);

  const record = useWrite(async ({ input, file }: { input: Record<string, unknown>; file?: File }) => {
    const encoding = JSON.stringify(input);
    // Kunci idempotensi yang sama untuk isian yang sama: klik ulang setelah jaringan putus tidak mencatat dua kali.
    if (attempt.current?.encoding !== encoding) attempt.current = { encoding, key: crypto.randomUUID() };
    const { data } = await api<{ id: string; status: string }[]>('/payments/batch', { method: 'POST', headers: { 'Idempotency-Key': attempt.current.key }, body: encoding });
    const verified = data.every((row) => row.status === 'VERIFIED');
    // Pembayaran sudah tersimpan; kegagalan upload bukti tidak membatalkannya.
    if (!file) return { verified };
    try {
      for (const row of data) await uploadAttachment({ ownerType: 'PAYMENT', ownerId: row.id }, 'PROOF', file);
      return { verified };
    } catch (error) { return { verified, uploadError: (error as Error).message }; }
  }, ({ verified, uploadError }: { verified: boolean; uploadError?: string }) => {
    onClose();
    toast(uploadError ? `Pembayaran tercatat, tetapi bukti gagal diunggah (${uploadError}). Unggah ulang dari detail booking.`
      : verified ? 'Pembayaran diterima. Kwitansi siap dicetak.' : 'Pembayaran tercatat, menunggu verifikasi', !!uploadError);
  });

  return <Modal open title={invoices.length === 1 ? `Catat pembayaran · ${invoices[0]!.number}` : 'Catat pembayaran'} onClose={onClose}>
    <Form onSubmit={(form) => {
      const file = form.get('proofFile');
      record.mutate({
        input: { items, method, reference: Text(form, 'reference'), proof: Text(form, 'proof') },
        file: file instanceof File && file.size > 0 ? file : undefined,
      });
    }} pending={record.isPending} error={record.error} action={`Catat pembayaran ${rp(total)}`} disabled={!items.length}>
      <div className="pay-items md:col-span-2">
        {invoices.map((row) => {
          const selected = row.id in amounts;
          return <div key={row.id} className="pay-item">
            <label className="pay-pick">
              {invoices.length > 1 && <input type="checkbox" checked={selected} onChange={(event) => setAmounts(({ [row.id]: _, ...rest }) => event.target.checked ? { ...rest, [row.id]: payableAmount(row) } : rest)} />}
              <span><b>{INVOICE_TYPES[row.type] ?? row.type}</b><small>{row.number} · sisa {rp(payableAmount(row))}</small></span>
            </label>
            <input aria-label={`Jumlah ${INVOICE_TYPES[row.type] ?? row.type} (Rp)`} type="number" min={1} max={payableAmount(row)} required disabled={!selected}
              value={selected && !Number.isNaN(amounts[row.id]) ? amounts[row.id] : ''} onChange={(event) => setAmounts({ ...amounts, [row.id]: event.target.valueAsNumber })} />
          </div>;
        })}
        <p className="pay-total"><span>Total diterima</span><b>{rp(total)}</b></p>
      </div>
      <fieldset className="pay-methods md:col-span-2"><legend>Metode pembayaran</legend>
        {methods.map(([value, label]) => <label key={value} className={method === value ? 'on' : ''}>
          <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} />{label}
        </label>)}
      </fieldset>
      <label>Nomor referensi (opsional)<input name="reference" maxLength={120} placeholder={REFERENCE_HINT[method]} /></label>
      {method !== 'CASH' && <label>Foto / PDF bukti (opsional)<input name="proofFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>}
      <label className={method === 'CASH' ? '' : 'md:col-span-2'}>Catatan (opsional)<input name="proof" maxLength={300} placeholder={method === 'CASH' ? 'mis. diterima dari penyewa' : 'mis. transfer dari rekening a.n. penyewa'} /></label>
    </Form>
  </Modal>;
}
