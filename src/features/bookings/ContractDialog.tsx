'use client';

import { Modal } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Booking } from './types';

type Contract = { id: string; status: 'DRAFT' | 'SIGNED' | 'VOID'; content: string; signedBy?: string; signedAt?: string };

export function ContractDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { can } = useAuth();
  const path = `/bookings/${booking.id}/contract`;
  const query = useResource<Contract | null>(path);
  const update = useWrite((content: string) => post(path, { content }));
  const sign = useWrite((signedBy: string) => post(path + '/sign', { signedBy }));
  const contract = query.data;
  const editable = can('booking.update') && ['DRAFT', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED'].includes(booking.status) && contract?.status !== 'SIGNED';
  return <Modal open title={`Kontrak ${booking.code}`} onClose={onClose} wide>
    <QueryState pending={query.isPending} error={query.error}>
      <div className="space-y-4">
        {contract && <p className="text-sm text-muted">Status {contract.status}{contract.signedBy && ` · Ditandatangani oleh ${contract.signedBy}`}</p>}
        {editable ? <Form error={update.error} pending={update.isPending} onSubmit={(form) => update.mutate(Text(form, 'content'))} action="Simpan kontrak">
          <label className="md:col-span-2">Isi perjanjian<textarea name="content" rows={8} required minLength={10} maxLength={20000} defaultValue={contract?.content} /></label>
        </Form> : <p className="whitespace-pre-wrap">{contract?.content ?? 'Kontrak belum dibuat.'}</p>}
        {contract?.status === 'DRAFT' && can('booking.update') && ['AWAITING_PAYMENT', 'CONFIRMED'].includes(booking.status) && <Form error={sign.error} pending={sign.isPending} onSubmit={(form) => sign.mutate(Text(form, 'signedBy'))} action="Catat tanda tangan">
          <label>Nama penanda tangan<input name="signedBy" required minLength={2} maxLength={120} defaultValue={booking.guest.fullName} /></label>
          <label className="flex items-center"><input type="checkbox" required />Tanda tangan telah diterima</label>
        </Form>}
      </div>
    </QueryState>
  </Modal>;
}
