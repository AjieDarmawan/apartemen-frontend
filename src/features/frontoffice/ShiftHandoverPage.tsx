'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Card, Chip, Empty, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { get, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { actionLabel, HANDOVER_STATUS } from './labels';

type Summary = {
  activity: Record<string, number>;
  payments: { method: string; count: number; amount: number }[];
  cash: { received: number; refunded: number; spent?: number; expected: number };
  /** incidents & lostFound belum ada di serah terima lama. */
  open: { complaints: number; parcels: number; visitors: number; arrivals: number; departures: number; incidents?: number; lostFound?: number };
};
type Preview = { periodStart: string; periodEnd: string; summary: Summary };
type Handover = {
  id: string; userId: string; shift: string; periodStart: string; periodEnd: string; cashExpected: number; cashCounted: number; summary: Summary;
  notes: string; status: string; acknowledgedBy: string | null; acknowledgedAt: string | null; ackNotes: string | null; createdAt: string;
};

const SHIFTS = ['Pagi', 'Siang', 'Malam'];
const time = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
/** Nilai input datetime-local (waktu perangkat) dari timestamp. */
const localInput = (stamp: string) => {
  const date = new Date(stamp);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function SummaryView({ summary }: { summary: Summary }) {
  const activity = Object.entries(summary.activity).filter(([action]) => action !== 'USER_LOGIN').sort((a, b) => b[1] - a[1]);
  const open = summary.open;
  const openRows: [string, number][] = [
    ['Komplain belum selesai', open.complaints], ['Paket belum diambil', open.parcels], ['Tamu masih di dalam', open.visitors],
    ['Check-in belum diproses', open.arrivals], ['Check-out jatuh tempo', open.departures],
    ...(open.incidents !== undefined ? [['Kejadian keamanan belum selesai', open.incidents], ['Barang temuan disimpan', open.lostFound ?? 0]] as [string, number][] : []),
  ];
  return <div className="grid gap-4 md:grid-cols-3">
    <section className="text-sm">
      <h3 className="mb-2 font-bold">Yang dikerjakan</h3>
      {activity.length ? <ul className="space-y-1">{activity.map(([action, count]) => <li key={action} className="flex justify-between gap-3"><span>{actionLabel(action)}</span><b>{count}</b></li>)}</ul>
        : <p className="text-muted">Belum ada aktivitas.</p>}
    </section>
    <section className="text-sm">
      <h3 className="mb-2 font-bold">Uang diterima</h3>
      {summary.payments.length ? <ul className="space-y-1">{summary.payments.map((row) => <li key={row.method} className="flex justify-between gap-3">
        <span>{PAYMENT_METHODS[row.method] ?? row.method} ({row.count})</span><b>{rp(row.amount)}</b></li>)}</ul> : <p className="text-muted">Tidak ada pembayaran.</p>}
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-1 border-t border-line pt-2">
        <dt>Tunai masuk</dt><dd className="m-0 text-right">{rp(summary.cash.received)}</dd>
        {summary.cash.refunded > 0 && <><dt>Tunai keluar (deposit)</dt><dd className="m-0 text-right">− {rp(summary.cash.refunded)}</dd></>}
        {(summary.cash.spent ?? 0) > 0 && <><dt>Tunai keluar (pengeluaran)</dt><dd className="m-0 text-right">− {rp(summary.cash.spent!)}</dd></>}
        <dt className="font-bold">Kas tunai seharusnya</dt><dd className="m-0 text-right font-bold">{rp(summary.cash.expected)}</dd>
      </dl>
    </section>
    <section className="text-sm">
      <h3 className="mb-2 font-bold">Masih terbuka</h3>
      <ul className="space-y-1">{openRows.map(([label, count]) => <li key={label} className="flex justify-between gap-3"><span>{label}</span><b className={count ? 'text-[var(--red)]' : ''}>{count}</b></li>)}</ul>
    </section>
  </div>;
}

export function ShiftHandoverPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [since, setSince] = useState<string>();
  const [counted, setCounted] = useState<number>();
  // Data lama tetap tampil saat jam mulai diubah, supaya isian form tidak hilang.
  const previewPath = `/shift-handovers/preview${since ? `?since=${encodeURIComponent(since)}` : ''}`;
  const preview = useQuery({ queryKey: ['resource', previewPath], queryFn: async () => (await get<Preview>(previewPath)).data, placeholderData: keepPreviousData });
  const filters = useFilters();
  const list = useList<Handover>(`/shift-handovers?${filters.params}`);
  const users = (list.result.data?.meta?.users ?? {}) as Record<string, string>;
  const [open, setOpen] = useState<Handover>();
  const [formKey, setFormKey] = useState(0);
  const submit = useWrite((form: FormData) => post('/shift-handovers', {
    shift: Text(form, 'shift'), periodStart: new Date(Text(form, 'periodStart')).toISOString(), cashCounted: NumberField(form, 'cashCounted'), notes: Text(form, 'notes'),
  }), () => { toast('Serah terima terkirim. Petugas berikutnya tinggal menerimanya.'); setFormKey((key) => key + 1); setCounted(undefined); setSince(undefined); });
  const acknowledge = useWrite((form: FormData) => post(`/shift-handovers/${open!.id}/acknowledge`, { notes: Text(form, 'ackNotes') || undefined }), () => { toast('Serah terima diterima'); setOpen(undefined); });
  const expected = preview.data?.summary.cash.expected ?? 0;
  const difference = counted === undefined ? undefined : counted - expected;

  return <>
    <PageHeader title="Serah terima shift" subtitle="Ringkasan kerja dan kas tunai Anda selama shift, untuk diterima petugas berikutnya." />
    <div className="space-y-4">
      <Card title="Shift saya" subtitle={preview.data && `${time(preview.data.periodStart)} – sekarang`}>
        <QueryState pending={preview.isPending} error={preview.error}>
          {preview.data && <div className="space-y-5">
            <SummaryView summary={preview.data.summary} />
            <Form key={formKey} onSubmit={(form) => submit.mutate(form)} pending={submit.isPending} error={submit.error} action="Kirim serah terima">
              <label>Shift<select name="shift" defaultValue={SHIFTS[0]}>{SHIFTS.map((shift) => <option key={shift}>{shift}</option>)}</select></label>
              <label>Mulai shift<input name="periodStart" type="datetime-local" required defaultValue={localInput(preview.data.periodStart)}
                onChange={(event) => {
                  // Di luar 24 jam terakhir: biarkan server menolak saat dikirim, ringkasan tidak diubah.
                  const start = new Date(event.target.value).getTime();
                  const age = Date.now() - start;
                  if (event.target.value && age > 0 && age <= 86_400_000) setSince(new Date(start).toISOString());
                }} /></label>
              <label>Kas tunai dihitung (Rp)<input name="cashCounted" type="number" min={0} required onChange={(event) => setCounted(event.target.value === '' ? undefined : Number(event.target.value))} /></label>
              <p className="self-end text-sm" role="status">
                {difference === undefined ? `Seharusnya ${rp(expected)}` : difference === 0 ? 'Kas sesuai.' : difference > 0 ? `Lebih ${rp(difference)}` : <span className="text-[var(--red)]">Kurang {rp(-difference)}</span>}
              </p>
              <label className="md:col-span-2">Catatan untuk shift berikutnya<textarea name="notes" maxLength={2000} placeholder="Tamu yang ditunggu, kunci yang dipinjam, komplain yang perlu ditindaklanjuti, selisih kas" /></label>
            </Form>
          </div>}
        </QueryState>
      </Card>
      <Card title="Riwayat serah terima">
        <ListFilters filters={filters} status={HANDOVER_STATUS} periodLabel="Tanggal" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
          <DataTable rows={list.result.data?.data ?? []} empty="Belum ada serah terima" columns={[
            { label: 'Shift', render: (row) => <><b>{row.shift}</b> · {users[row.userId] ?? '—'}<p className="text-xs text-muted">{time(row.periodStart)} – {time(row.periodEnd)}</p></> },
            { label: 'Kas tunai', render: (row) => <>{rp(row.cashCounted)}{row.cashCounted !== row.cashExpected
              && <p className="text-xs text-[var(--red)]">{row.cashCounted > row.cashExpected ? 'Lebih' : 'Kurang'} {rp(Math.abs(row.cashCounted - row.cashExpected))}</p>}</> },
            { label: 'Catatan', render: (row) => <p className="max-w-sm text-sm">{row.notes || '—'}</p> },
            { label: 'Status', render: (row) => <><Chip color={row.status === 'ACKNOWLEDGED' ? '--grn' : '--amb'}>{HANDOVER_STATUS[row.status] ?? row.status}</Chip>
              {row.acknowledgedBy && <p className="text-xs text-muted">{users[row.acknowledgedBy]}{row.acknowledgedAt && ` · ${time(row.acknowledgedAt)}`}</p>}</> },
            { label: 'Aksi', render: (row) => <button className={row.status === 'SUBMITTED' && row.userId !== user?.id ? 'btn s p' : 'btn s'} onClick={() => { acknowledge.reset(); setOpen(row); }}>
              {row.status === 'SUBMITTED' && row.userId !== user?.id ? 'Terima' : 'Lihat'}</button> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    <Modal wide open={!!open} title={open && `Shift ${open.shift} · ${users[open.userId] ?? ''}`} onClose={() => { if (!acknowledge.isPending) setOpen(undefined); }}>
      {open && <div className="space-y-4">
        <p className="text-sm text-muted">{time(open.periodStart)} – {time(open.periodEnd)} · kas dihitung {rp(open.cashCounted)} dari seharusnya {rp(open.cashExpected)}</p>
        <SummaryView summary={open.summary} />
        {open.notes ? <p className="rounded-panel bg-canvas p-3 text-sm"><b>Catatan:</b> {open.notes}</p> : <Empty>Tanpa catatan.</Empty>}
        {open.ackNotes && <p className="text-sm"><b>Catatan penerima:</b> {open.ackNotes}</p>}
        {open.status === 'SUBMITTED' && open.userId !== user?.id && <Form onSubmit={(form) => acknowledge.mutate(form)} pending={acknowledge.isPending} error={acknowledge.error} action="Terima serah terima">
          <label className="md:col-span-2">Catatan penerima<input name="ackNotes" maxLength={500} placeholder="Mis. kas sudah dihitung ulang, sesuai" /></label>
        </Form>}
      </div>}
    </Modal>
  </>;
}
