'use client';

import { useState } from 'react';
import { Modal, useToast } from '@/components/ui';
import { Form, NumberField, Text, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { rp } from '@/lib/format';

export interface AdjustTarget { id: string; number: string; source: 'RENT' | 'BUILDING'; remaining: number }

/** Kurangi tagihan (nota kredit) atau ajukan penghapusan piutang yang tidak tertagih. */
export function AdjustDialog({ target, onClose }: { target: AdjustTarget; onClose: () => void }) {
  const toast = useToast();
  const [id] = useState(() => crypto.randomUUID());
  const [kind, setKind] = useState<'CREDIT_NOTE' | 'WRITE_OFF'>('CREDIT_NOTE');
  const save = useWrite((form: FormData) => post<{ number: string; status: string }>('/receivable-adjustments', {
    id, kind, amount: NumberField(form, 'amount'), reason: Text(form, 'reason'), ...(target.source === 'RENT' ? { invoiceId: target.id } : { buildingInvoiceId: target.id }),
  }), ({ data }) => { toast(data.status === 'POSTED' ? `Nota kredit ${data.number} berlaku` : `Penghapusan ${data.number} menunggu persetujuan`); onClose(); });
  return <Modal open title={`Kurangi tagihan ${target.number}`} description={`Sisa tagihan ${rp(target.remaining)}`} onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={kind === 'CREDIT_NOTE' ? 'Terbitkan nota kredit' : 'Ajukan penghapusan'}>
      <label className="md:col-span-2">Jenis<select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
        <option value="CREDIT_NOTE">Nota kredit (kompensasi atau salah tagih)</option><option value="WRITE_OFF">Hapus piutang (tidak bisa ditagih lagi)</option>
      </select></label>
      <label>Jumlah (Rp)<input key={kind} name="amount" type="number" required min={1} max={target.remaining} defaultValue={kind === 'WRITE_OFF' ? target.remaining : undefined} /></label>
      <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder={kind === 'CREDIT_NOTE' ? 'Mis. kompensasi AC mati 2 hari' : 'Mis. penyewa pindah dan tidak bisa dihubungi'} /></label>
      <p className="text-sm text-muted md:col-span-2">{kind === 'CREDIT_NOTE' ? 'Sisa tagihan langsung berkurang dan pendapatan dikoreksi.' : 'Tagihan ditutup setelah disetujui orang lain. Nilainya menjadi kerugian, memakai cadangan piutang lebih dulu.'}</p>
    </Form>
  </Modal>;
}
