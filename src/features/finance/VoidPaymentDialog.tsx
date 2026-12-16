'use client';

import { Modal, useToast } from '@/components/ui';
import { Form, Text, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { rp } from '@/lib/format';

export type VoidTarget = { id: string; amount: number; receiptNumber?: string | null; invoiceNumber: string };

/** Koreksi pembayaran yang salah catat: saldo invoice kembali, kwitansi ditandai batal. */
export function VoidPaymentDialog({ payment, onClose }: { payment: VoidTarget; onClose: () => void }) {
  const toast = useToast();
  const write = useWrite((reason: string) => post(`/payments/${payment.id}/void`, { reason }), () => {
    toast(`Pembayaran ${rp(payment.amount)} dibatalkan. Sisa tagihan ${payment.invoiceNumber} bertambah lagi.`);
    onClose();
  });
  return <Modal open title="Batalkan pembayaran" onClose={() => { if (!write.isPending) onClose(); }}>
    <Form onSubmit={(form) => write.mutate(Text(form, 'reason'))} pending={write.isPending} error={write.error} action="Batalkan pembayaran">
      <div className="space-y-2 text-sm md:col-span-2">
        <p><b>{rp(payment.amount)}</b> untuk {payment.invoiceNumber}{payment.receiptNumber && <> · kwitansi {payment.receiptNumber}</>}</p>
        <p className="text-muted">Gunakan untuk salah input (nominal, invoice, atau uang tidak jadi diterima). Sisa tagihan kembali seperti sebelum pembayaran,
          kwitansinya tidak berlaku, dan booking yang belum check-in bisa kembali menunggu pembayaran. Untuk mengembalikan uang ke penyewa, pakai pengembalian deposit.</p>
      </div>
      <label className="md:col-span-2">Alasan<textarea name="reason" minLength={3} maxLength={300} required placeholder="Mis. salah input nominal, seharusnya Rp 700.000" /></label>
    </Form>
  </Modal>;
}
