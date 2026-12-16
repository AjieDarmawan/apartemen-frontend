import { useState } from 'react';
import { Modal, useToast } from '@/components/ui';
import { Form, NumberField, Text, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import type { Price } from './types';

export interface PriceTarget { path: string; title: string; note?: string; current?: Omit<Price, 'effectiveFrom'> | null }
const FIELDS = [['daily', 'Per malam'], ['weekly', 'Per minggu'], ['monthly', 'Per bulan'], ['deposit', 'Deposit']] as const;

/** Ubah harga = tambah tarif baru dengan tanggal berlaku; tarif lama tetap tersimpan sebagai riwayat. */
export function PriceDialog({ target, onClose }: { target: PriceTarget; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [today] = useState(() => todayIn(user?.company?.timezone));
  const write = useWrite((form: FormData) => post(target.path, {
    daily: NumberField(form, 'daily'), weekly: NumberField(form, 'weekly'), monthly: NumberField(form, 'monthly'), deposit: NumberField(form, 'deposit'), effectiveFrom: Text(form, 'effectiveFrom'),
  }), () => { toast('Harga disimpan'); onClose(); });
  return <Modal open title={target.title} onClose={onClose}>
    <Form onSubmit={(form) => write.mutate(form)} pending={write.isPending} error={write.error} action="Simpan harga">
      {target.note && <p className="md:col-span-2">{target.note}</p>}
      {FIELDS.map(([name, label]) => <label key={name}>{label} (Rp)<input name={name} type="number" min={0} max={1000000000000} step={1} required defaultValue={target.current?.[name]} /></label>)}
      <label>Berlaku untuk sewa mulai<input type="date" name="effectiveFrom" required defaultValue={today} /></label>
      <p className="text-sm text-muted md:col-span-2">Booking yang sudah dibuat tetap memakai harga lama.</p>
    </Form>
  </Modal>;
}
