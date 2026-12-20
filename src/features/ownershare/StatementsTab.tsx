'use client';

import { useState } from 'react';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Card, Chip, ErrorState, useToast } from '@/components/ui';
import { DataTable, QueryState, useList, useWrite } from '@/components/Workspace';
import { monthName } from '@/features/accounting/shared';
import { shiftMonth } from '@/features/building/labels';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { todayIn } from '@/lib/period';
import { SCHEMES, STATEMENT_COLORS, STATEMENT_STATUS, type Statement } from './shared';
import { StatementDialog } from './StatementDialog';

export function StatementsTab() {
  const { user, can } = useAuth();
  const toast = useToast();
  const thisMonth = todayIn(user?.company?.timezone).slice(0, 7);
  const [period, setPeriod] = useState(shiftMonth(thisMonth, -1));
  const filters = useFilters();
  const query = new URLSearchParams(filters.params);
  if (period) query.set('period', period);
  const list = useList<Statement>(`/owner-statements?${query}`);
  const [open, setOpen] = useState<string>();
  const generate = useWrite(() => post<{ count: number }>('/owner-statements/generate', { period }), ({ data }) => toast(data.count ? `${data.count} laporan dibuat` : 'Tidak ada laporan baru untuk bulan ini'));
  const meta = list.result.data?.meta;
  return <Card title="Laporan bulanan" subtitle={meta && Number(meta.total) > 0 ? `Pendapatan ${rp(Number(meta.revenue))} · diterima pemilik ${rp(Number(meta.netPayable))}` : 'Draf dibuat otomatis tiap awal bulan untuk semua perjanjian yang berlaku.'}
    actions={can('owner.share.manage') && period && <button className="btn p" disabled={generate.isPending || period > thisMonth} aria-busy={generate.isPending} onClick={() => generate.mutate(undefined)}>{generate.isPending ? 'Menghitung…' : `Buat laporan ${monthName(period)}`}</button>}>
    {Boolean(generate.error) && <div className="mb-4"><ErrorState error={generate.error} /></div>}
    <div className="list-filters"><label>Bulan<input type="month" max={thisMonth} value={period} onChange={(event) => setPeriod(event.target.value)} /></label></div>
    <ListFilters filters={filters} search="Nomor, unit, atau pemilik" status={STATEMENT_STATUS} period={false} />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada laporan" columns={[
        { label: 'Unit', render: (row) => <><button type="button" className="text-left font-bold underline-offset-2 hover:underline" onClick={() => setOpen(row.id)}>{row.unitNumber}</button><p className="text-xs text-muted">{[row.number, !period && monthName(row.period)].filter(Boolean).join(' · ')}</p></> },
        { label: 'Pemilik', render: (row) => <>{row.ownerName}<p className="text-xs text-muted">{SCHEMES[row.scheme]}</p></> },
        { label: 'Terisi', render: (row) => <span className="tabular-nums">{row.nightsSold} / {row.nightsAvailable} malam</span> },
        { label: 'Pendapatan', render: (row) => <span className="tabular-nums">{rp(row.revenue)}</span> },
        { label: 'Diterima pemilik', render: (row) => <><b className="tabular-nums">{rp(row.netPayable)}</b>{row.carriedOut > 0 && <p className="text-xs text-[var(--red)]">kurang {rp(row.carriedOut)}</p>}</> },
        { label: 'Status', render: (row) => <Chip color={STATEMENT_COLORS[row.status]!}>{STATEMENT_STATUS[row.status]}</Chip> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row.id)}>{row.status === 'DRAFT' && can('owner.share.manage') ? 'Periksa' : 'Detail'}</button> },
      ]} />{list.pages}
    </QueryState>
    {open && <StatementDialog key={open} id={open} onClose={() => setOpen(undefined)} />}
  </Card>;
}
