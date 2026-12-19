'use client';

import { useState } from 'react';
import { Card, Chip } from '@/components/ui';
import { DataTable, QueryState, useList, useResource } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { PURPOSES, ReasonDialog, type Ask } from './shared';

type Payment = {
  id: string; number: string; vendorName: string; purpose: string; paymentDate: string; amount: number; method: string; cashAccountName: string | null; reference: string | null; status: string; voidReason: string | null; createdByName: string | null;
  bills: { number: string; kind: string; amount: number }[];
};

export function PaymentsTab() {
  const { can } = useAuth();
  const filters = useFilters({ status: 'POSTED' }, 'purpose');
  const list = useList<Payment>(`/vendor-payments?${filters.params}`);
  const [ask, setAsk] = useState<Ask>();
  return <Card title="Pembayaran ke vendor" subtitle="Bayar tagihan dari tab Tagihan; uang muka dari tab Vendor.">
    <ListFilters filters={filters} search="Nomor, referensi, atau vendor" status={{ POSTED: 'Tercatat', VOIDED: 'Dibatalkan' }} kind={{ label: 'Jenis', options: PURPOSES }} periodLabel="Tanggal" />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada pembayaran" columns={[
        { label: 'Pembayaran', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{fd(row.paymentDate, true)} · {row.createdByName}</p></> },
        { label: 'Vendor', render: (row) => <>{row.vendorName}<p className="text-xs text-muted">{PURPOSES[row.purpose]}{row.bills.length > 0 && ` ${row.bills.map((bill) => bill.number).join(', ')}`}</p></> },
        { label: 'Jumlah', render: (row) => <><b className={`tabular-nums ${row.status === 'VOIDED' ? 'line-through' : ''}`}>{rp(row.amount)}</b><p className="text-xs text-muted">{[row.cashAccountName ?? PAYMENT_METHODS[row.method], row.reference].filter(Boolean).join(' · ')}</p></> },
        { label: 'Status', render: (row) => <><Chip color={row.status === 'POSTED' ? '--grn' : '--gry'}>{row.status === 'POSTED' ? 'Tercatat' : 'Dibatalkan'}</Chip>{row.voidReason && <p className="text-xs text-muted">{row.voidReason}</p>}</> },
        { label: 'Aksi', render: (row) => row.status === 'POSTED' && can('bill.pay') ? <button className="btn s d" onClick={() => setAsk({ path: `/vendor-payments/${row.id}/void`, title: `Batalkan ${row.number}`, text: `${row.vendorName} · ${rp(row.amount)}. Tagihannya kembali belum dibayar.`, action: 'Batalkan pembayaran', done: 'Pembayaran dibatalkan' })}>Batalkan</button> : null },
      ]} />{list.pages}
    </QueryState>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </Card>;
}

type Aging = { vendorId: string; vendorName: string; current: number; d30: number; d60: number; d90: number; over: number; total: number };
const COLUMNS = [['current', 'Belum jatuh tempo'], ['d30', '1–30 hari'], ['d60', '31–60 hari'], ['d90', '61–90 hari'], ['over', '> 90 hari']] as const;

/** Umur utang per vendor hari ini. */
export function AgingTab() {
  const { data, isPending, error } = useResource<Aging[]>('/vendor-bills/aging');
  const sum = (key: keyof Omit<Aging, 'vendorId' | 'vendorName'>) => (data ?? []).reduce((total, row) => total + row[key], 0);
  const cell = (value: number, late: boolean, bold = false) => <span className={`tabular-nums ${late && value > 0 ? 'text-[var(--red)]' : ''} ${bold ? 'font-bold' : ''}`}>{value ? rp(value) : '–'}</span>;
  const rows = data?.length ? [...data.map((row) => ({ ...row, id: row.vendorId, bold: false })), { id: 'total', vendorId: '', vendorName: 'Total', bold: true, current: sum('current'), d30: sum('d30'), d60: sum('d60'), d90: sum('d90'), over: sum('over'), total: sum('total') }] : [];
  return <Card title="Umur utang" subtitle="Sisa tagihan per vendor menurut lama lewat jatuh tempo. Nota kredit mengurangi kolom pertama.">
    <QueryState pending={isPending} error={error}>
      <DataTable rows={rows} empty="Tidak ada utang ke vendor" columns={[
        { label: 'Vendor', render: (row) => (row.bold ? <b>{row.vendorName}</b> : row.vendorName) },
        ...COLUMNS.map(([key, label]) => ({ label, render: (row: typeof rows[number]) => cell(row[key], key !== 'current', row.bold) })),
        { label: 'Total', render: (row) => cell(row.total, false, true) },
      ]} />
    </QueryState>
  </Card>;
}
