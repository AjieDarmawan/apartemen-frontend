'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, Chip, useToast } from '@/components/ui';
import { DataTable, QueryState, useWrite } from '@/components/Workspace';
import { ApiError, get, api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { monthLabel, UTILITIES, UTILITY_UNIT } from './labels';
import { usePropertyPicker } from './usePropertyPicker';

type Row = {
  unitId: string; unitNumber: string; ownerName: string | null; lastReading: number | null;
  reading: { id: string; previousReading: number; currentReading: number; usage: number; notes: string | null; invoiced: boolean; recordedBy: string | null; recordedAt: string } | null;
};

/** Catat angka meteran listrik/air per unit untuk satu bulan; angka awal otomatis dari angka akhir bulan lalu. */
export function MetersTab() {
  const { user, can } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const { propertyId, select } = usePropertyPicker();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [utility, setUtility] = useState('ELECTRICITY');
  const [q, setQ] = useState('');
  const path = `/meter-readings?propertyId=${propertyId}&period=${period}&utility=${utility}`;
  const list = useQuery({ queryKey: ['resource', path], queryFn: () => get<Row[]>(path), enabled: !!propertyId && /^\d{4}-\d{2}$/.test(period) });
  const rows = (list.data?.data ?? []).filter((row) => !q || row.unitNumber.toLowerCase().includes(q.toLowerCase()));
  const done = rows.filter((row) => row.reading).length;
  const unit = UTILITY_UNIT[utility];
  const edit = can('meter.record');

  return <Card title={`Meteran ${UTILITIES[utility]?.toLowerCase()} · ${monthLabel(period)}`}
    subtitle={rows.length ? `${done} dari ${rows.length} unit sudah dicatat. Angka yang sudah masuk tagihan terkunci; batalkan tagihannya untuk mengoreksi.` : undefined}>
    <div className="list-filters">
      {select}
      <label>Bulan<input type="month" value={period} max={today.slice(0, 7)} required onChange={(event) => setPeriod(event.target.value)} /></label>
      <label>Utilitas<select value={utility} onChange={(event) => setUtility(event.target.value)}>
        {Object.entries(UTILITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="grow">Cari unit<input type="search" value={q} maxLength={20} onChange={(event) => setQ(event.target.value)} /></label>
    </div>
    <QueryState pending={list.isPending && list.fetchStatus !== 'idle'} error={list.error}>
      <DataTable rows={rows.map((row) => ({ ...row, id: row.unitId }))} empty="Tidak ada unit" columns={[
        { label: 'Unit', render: (row) => <><b>{row.unitNumber}</b><p className="text-xs text-muted">{row.ownerName ?? 'Tanpa pemilik'}</p></> },
        { label: `Angka awal (${unit})`, render: (row) => row.reading?.previousReading ?? row.lastReading ?? <span className="text-xs text-muted">Bacaan pertama</span> },
        { label: `Angka akhir & pemakaian`, render: (row) => <ReadingInput key={`${path}:${row.unitId}:${row.reading?.currentReading}`} row={row} utility={utility} period={period} unit={unit!} edit={edit} /> },
      ]} />
    </QueryState>
  </Card>;
}

function ReadingInput({ row, utility, period, unit, edit }: { row: Row & { id: string }; utility: string; period: string; unit: string; edit: boolean }) {
  const toast = useToast();
  const first = !row.reading && row.lastReading === null;
  const [previous, setPrevious] = useState(row.reading?.previousReading ?? row.lastReading ?? undefined);
  const [current, setCurrent] = useState<number | undefined>(row.reading?.currentReading);
  const save = useWrite(() => api('/meter-readings', {
    method: 'PUT', body: JSON.stringify({ unitId: row.unitId, utility, period, currentReading: current, previousReading: first || row.reading ? previous : undefined }),
  }), () => toast(`Meteran unit ${row.unitNumber} disimpan`));
  if (row.reading?.invoiced || !edit) {
    return row.reading ? <><b>{row.reading.currentReading}</b> · {row.reading.usage} {unit} {row.reading.invoiced && <Chip color="--blu">Sudah ditagih</Chip>}</> : <span className="text-muted">Belum dicatat</span>;
  }
  const usage = current !== undefined && previous !== undefined && !Number.isNaN(current) ? Math.round((current - previous) * 100) / 100 : null;
  const changed = current !== row.reading?.currentReading || previous !== (row.reading?.previousReading ?? row.lastReading ?? undefined);
  return <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); save.mutate(undefined); }}>
    {(first || row.reading) && <input aria-label={`Angka awal unit ${row.unitNumber}`} className="w-28" type="number" step="0.01" min={0} required placeholder="Awal"
      value={previous ?? ''} onChange={(event) => setPrevious(event.target.value === '' ? undefined : event.target.valueAsNumber)} />}
    <input aria-label={`Angka akhir unit ${row.unitNumber}`} className="w-28" type="number" step="0.01" min={previous ?? 0} required placeholder="Akhir"
      value={current ?? ''} onChange={(event) => setCurrent(event.target.value === '' ? undefined : event.target.valueAsNumber)} />
    {usage !== null && <span className={`text-sm ${usage < 0 ? 'text-danger' : 'text-muted'}`}>{usage} {unit}</span>}
    <button className="btn s" disabled={save.isPending || !changed || current === undefined}>{row.reading ? 'Koreksi' : 'Simpan'}</button>
    {row.reading && !changed && <span className="text-xs text-muted">{row.reading.recordedBy}</span>}
    {save.error && <span className="text-xs text-danger" role="alert">{save.error instanceof ApiError ? save.error.message : 'Gagal menyimpan'}</span>}
  </form>;
}
