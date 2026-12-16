'use client';

import { useState } from 'react';
import { Card, ErrorState, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { fd, rp } from '@/lib/format';
import type { Booking } from './types';

type Preview = { balance: number; penalty: number; refund: number; deduction: number; additionalInvoice: number; outstanding: number };

export function StayPage({ direction }: { direction: 'in' | 'out' }) {
  const arriving = direction === 'in';
  const [selected, setSelected] = useState<Booking>();
  const [preview, setPreview] = useState<{ data: Preview; input: Record<string, unknown> }>();
  const { result, pages } = useList<Booking>(`/bookings?status=${arriving ? 'CONFIRMED' : 'CHECKED_IN'}`);
  const write = useWrite((input: Record<string, unknown>) => post(`/bookings/${selected!.id}/check-${direction}`, input), () => setSelected(undefined));
  const estimate = useWrite(async (input: Record<string, unknown>) => ({
    input, data: (await post<Preview>(`/bookings/${selected!.id}/check-out/preview`, input)).data,
  }), setPreview);

  return <>
    <PageHeader title={arriving ? 'Check-in' : 'Check-out'} subtitle={arriving ? 'Booking terkonfirmasi yang siap diproses.' : 'Selesaikan inspeksi, kunci, dan deposit penyewa.'} />
    <Card><QueryState pending={result.isPending} error={result.error}>
      <DataTable rows={result.data?.data ?? []} columns={[
        { label: 'Booking', render: (row) => <b>{row.code}</b> },
        { label: 'Penyewa', render: (row) => row.guest.fullName },
        { label: 'Unit', render: (row) => row.unit.number },
        { label: 'Tanggal', render: (row) => fd(arriving ? row.startDate : row.endDate) },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => { write.reset(); estimate.reset(); setPreview(undefined); setSelected(row); }}>Proses</button> },
      ]} />
      {pages}
    </QueryState></Card>
    <Modal open={!!selected} onClose={() => { if (!write.isPending && !estimate.isPending) setSelected(undefined); }} title={selected && `${arriving ? 'Check-in' : 'Check-out'} ${selected.code}`}>
      {arriving ? <Form pending={write.isPending} error={write.error} action="Selesaikan check-in" onSubmit={(form) => write.mutate({
        identityVerified: form.has('identityVerified'), keysCount: NumberField(form, 'keysCount'), accessCard: Text(form, 'accessCard') || undefined,
      })}>
        <label>Jumlah kunci<input name="keysCount" type="number" min={0} max={20} defaultValue={1} required /></label>
        <label>Nomor kartu akses<input name="accessCard" maxLength={40} /></label>
        <label className="flex items-center"><input name="identityVerified" type="checkbox" required />Identitas sudah diverifikasi</label>
      </Form> : <div className="space-y-4" onChange={() => setPreview(undefined)}>
        <Form pending={estimate.isPending || write.isPending} error={estimate.error} action="Hitung settlement" onSubmit={(form) => estimate.mutate({
          lateHours: NumberField(form, 'lateHours'), cleaning: NumberField(form, 'cleaning'), nextStatus: Text(form, 'nextStatus'),
          keysReturned: form.has('keysReturned'), cardReturned: form.has('cardReturned'),
          items: Text(form, 'item') ? [{ name: Text(form, 'item'), condition: Text(form, 'condition'), charge: NumberField(form, 'charge') }] : [],
        })}>
          <label>Terlambat (jam)<input name="lateHours" type="number" min={0} max={240} defaultValue={0} /></label>
          <label>Biaya cleaning (Rp)<input name="cleaning" type="number" min={0} defaultValue={0} /></label>
          <label>Item inspeksi<input name="item" maxLength={80} /></label>
          <label>Kondisi item<select name="condition"><option value="GOOD">Baik</option><option value="DAMAGED">Rusak</option><option value="MISSING">Hilang</option></select></label>
          <label>Biaya item (Rp)<input name="charge" type="number" min={0} defaultValue={0} /></label>
          <label>Status unit<select name="nextStatus"><option value="CLEANING">Cleaning</option><option value="MAINTENANCE">Maintenance</option></select></label>
          <label className="flex items-center"><input name="keysReturned" type="checkbox" />Kunci dikembalikan</label>
          <label className="flex items-center"><input name="cardReturned" type="checkbox" />Kartu dikembalikan</label>
        </Form>
        {preview && <div className="space-y-3 rounded-panel border border-line p-4">
          <dl className="grid grid-cols-[1fr_auto] gap-2">
            {([['Saldo deposit', 'balance'], ['Denda', 'penalty'], ['Potongan', 'deduction'], ['Refund', 'refund'], ['Invoice denda', 'additionalInvoice'], ['Tagihan terbuka', 'outstanding']] as const).map(([label, key]) => <div className="contents" key={key}><dt>{label}</dt><dd>{rp(preview.data[key])}</dd></div>)}
          </dl>
          {write.error && <ErrorState error={write.error} />}
          <button className="btn p" disabled={write.isPending || preview.data.outstanding > 0} onClick={() => write.mutate(preview.input)}>Selesaikan check-out</button>
        </div>}
      </div>}
    </Modal>
  </>;
}
