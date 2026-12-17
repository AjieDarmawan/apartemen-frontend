import { Fragment, useState } from 'react';
import { Modal, useToast } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { lengthOf, type PriceItem, type PriceTarget, type RentalType } from './types';

export interface PriceEdit { target: PriceTarget; title: string; note?: string; current?: PriceItem[] }

/** Ubah harga = tambah harga baru dengan tanggal berlaku; harga lama tetap tersimpan sebagai riwayat. */
export function PriceDialog({ edit, onClose }: { edit: PriceEdit; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [today] = useState(() => todayIn(user?.company?.timezone));
  const types = useResource<RentalType[]>('/rental-types');
  const active = types.data?.filter((type) => type.isActive) ?? [];
  const currentOf = (id: string) => edit.current?.find((item) => item.rentalTypeId === id);
  const write = useWrite(async (form: FormData) => {
    const items = active.filter((type) => Text(form, `price-${type.id}`) !== '')
      .map((type) => ({ rentalTypeId: type.id, price: Number(Text(form, `price-${type.id}`)), deposit: Number(Text(form, `deposit-${type.id}`)) }));
    if (!items.length) throw new Error('Isi harga untuk minimal satu jenis sewa.');
    // Harga jenis sewa yang sedang nonaktif ikut disimpan supaya tidak hilang saat diaktifkan lagi.
    const hidden = (edit.current ?? []).filter((item) => !active.some((type) => type.id === item.rentalTypeId)).map(({ rentalTypeId, price, deposit }) => ({ rentalTypeId, price, deposit }));
    return post('/prices', { ...edit.target, effectiveFrom: Text(form, 'effectiveFrom'), items: [...items, ...hidden] });
  }, () => { toast('Harga disimpan'); onClose(); });
  return <Modal open title={edit.title} onClose={onClose}>
    <QueryState pending={types.isPending} error={types.error}>
      <Form onSubmit={(form) => write.mutate(form)} pending={write.isPending} error={write.error} action="Simpan harga">
        <p className="md:col-span-2">{edit.note} Kosongkan harga bila tidak disewakan dengan jenis itu.</p>
        {active.map((type) => <Fragment key={type.id}>
          <label>Harga {type.name} per {type.length === 1 ? lengthOf(type).slice(2) : lengthOf(type)} (Rp)<input name={`price-${type.id}`} type="number" min={0} max={1000000000000} step={1} defaultValue={currentOf(type.id)?.price} /></label>
          <label>Deposit {type.name} (Rp)<input name={`deposit-${type.id}`} type="number" min={0} max={1000000000000} step={1} defaultValue={currentOf(type.id)?.deposit} placeholder="0" /></label>
        </Fragment>)}
        <label>Berlaku untuk sewa mulai<input type="date" name="effectiveFrom" required defaultValue={today} /></label>
        <p className="text-sm text-muted md:col-span-2">Deposit dibayar sekali per booking. Booking yang sudah dibuat tetap memakai harga lama.</p>
      </Form>
    </QueryState>
  </Modal>;
}
