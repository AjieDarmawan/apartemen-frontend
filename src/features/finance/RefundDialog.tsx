'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui';
import { Form, NumberField, Text, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { rp } from '@/lib/format';

export type RefundTask = { code: string } & (
  | { action: 'approve' | 'reject' | 'mark-paid'; id: string; amount: number }
  /** Ajukan (lagi) pengembalian saldo deposit setelah sewa berakhir. */
  | { action: 'request'; bookingId: string; balance: number }
);
const TITLES = { approve: 'Setujui pengembalian', reject: 'Tolak pengembalian', 'mark-paid': 'Catat uang sudah dikembalikan', request: 'Ajukan pengembalian' };

export function RefundDialog({ task, onClose }: { task: RefundTask; onClose: () => void }) {
  const [cash, setCash] = useState(false);
  const [amount, setAmount] = useState(task.action === 'request' ? task.balance : 0);
  const write = useWrite((form: FormData) => task.action === 'request'
    ? post(`/deposits/${task.bookingId}/refund`, { amount: NumberField(form, 'amount'), reason: Text(form, 'reason') })
    : post(`/refunds/${task.id}/${task.action}`, task.action === 'approve' ? {} : { reason: Text(form, 'reason'), ...(task.action === 'mark-paid' ? { method: Text(form, 'method') } : {}) }), onClose);
  const kept = task.action === 'request' ? task.balance - amount : 0;
  return <Modal open title={`${TITLES[task.action]} deposit · ${task.code}`} onClose={onClose}>
    <Form onSubmit={(form) => write.mutate(form)} pending={write.isPending} error={write.error} action={TITLES[task.action]}>
      {task.action === 'request' ? <>
        <p className="md:col-span-2">Saldo deposit {rp(task.balance)}. Setelah diajukan, pengembalian perlu disetujui lalu dibayar ke penyewa.</p>
        <label>Dikembalikan ke penyewa (Rp)<input name="amount" type="number" min={0} max={task.balance} step={1} required value={Number.isNaN(amount) ? '' : amount} onChange={(event) => setAmount(event.target.valueAsNumber)} /></label>
        <label>Keterangan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. ganti remote AC yang hilang" /></label>
        {kept > 0 && kept <= task.balance && <p className="md:col-span-2" role="status">{rp(kept)} sisanya dicatat sebagai potongan dan tidak dikembalikan.</p>}
      </> : <p className="md:col-span-2">Jumlah yang dikembalikan <b>{rp(task.amount)}</b>.
        {task.action === 'approve' && ' Setelah disetujui, transfer atau serahkan uangnya ke penyewa, lalu catat di sini.'}
        {task.action === 'reject' && ' Saldo deposit tetap tersimpan dan bisa diajukan lagi dengan jumlah yang berbeda.'}
        {task.action === 'mark-paid' && ' Aplikasi ini tidak mengirim uang. Catat setelah uangnya benar-benar diterima penyewa.'}
      </p>}
      {task.action === 'reject' && <label className="md:col-span-2">Alasan penolakan<textarea name="reason" required minLength={3} maxLength={300} /></label>}
      {task.action === 'mark-paid' && <>
        <label>Dikembalikan lewat<select name="method" value={cash ? 'CASH' : 'BANK_TRANSFER'} onChange={(event) => setCash(event.target.value === 'CASH')}><option value="BANK_TRANSFER">Transfer bank</option><option value="CASH">Tunai</option></select></label>
        <label>{cash ? 'Diterima oleh' : 'Referensi transfer'}<input name="reason" required minLength={3} maxLength={300} placeholder={cash ? 'Nama penerima' : 'No. referensi bank'} /></label>
      </>}
    </Form>
  </Modal>;
}
