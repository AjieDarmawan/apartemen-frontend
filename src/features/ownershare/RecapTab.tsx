'use client';

import { useState } from 'react';
import { Card, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { ExportButtons } from '@/features/accounting/ExportButtons';
import { amount } from '@/features/accounting/shared';
import { patch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import type { Amounts } from './shared';

type Recap = Amounts & { ownerId: string; unitId: string; ownerName: string; unitNumber: string; months: number };
const COLUMNS: [string, (row: Recap) => number][] = [
  ['Pendapatan', (row) => row.revenue], ['Biaya', (row) => row.deductions], ['Hak pemilik', (row) => row.ownerShare + row.guaranteeTopup + row.adjustments], ['PPh', (row) => row.wht], ['Biaya & iuran pemilik', (row) => row.offsetOwnerCharges + row.offsetBuilding], ['Diterima', (row) => row.netPayable],
];

export function RecapTab() {
  const { user } = useAuth();
  const thisYear = Number(todayIn(user?.company?.timezone).slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const recap = useResource<Recap[]>(`/owner-statements/recap?year=${year}`);
  const rows = recap.data;
  const total = (pick: (row: Recap) => number) => (rows ?? []).reduce((sum, row) => sum + pick(row), 0);
  return <Card title={`Rekap ${year}`} subtitle="Dari laporan yang sudah disetujui."
    actions={<ExportButtons name={`rekap-bagi-hasil-${year}`} title="Rekap bagi hasil pemilik" subtitle={`Tahun ${year}`} head={['Pemilik', 'Unit', 'Bulan', 'Malam terjual', ...COLUMNS.map(([label]) => label)]}
      rows={rows && [...rows.map((row) => [row.ownerName, row.unitNumber, row.months, row.nightsSold, ...COLUMNS.map(([, pick]) => pick(row))]), ['Total', '', '', total((row) => row.nightsSold), ...COLUMNS.map(([, pick]) => total(pick))]]} />}>
    <div className="list-filters"><label>Tahun<select value={year} onChange={(event) => setYear(Number(event.target.value))}>{[0, 1, 2, 3, 4].map((back) => <option key={back} value={thisYear - back}>{thisYear - back}</option>)}</select></label></div>
    <QueryState pending={recap.isPending} error={recap.error}>
      <DataTable rows={rows?.length ? [...rows.map((row) => ({ ...row, id: `${row.ownerId}-${row.unitId}` })), { id: 'total' } as Recap & { id: string }] : []} empty="Belum ada laporan yang disetujui di tahun ini" columns={[
        { label: 'Pemilik', render: (row) => row.id === 'total' ? <b>Total</b> : <><b>{row.ownerName}</b><p className="text-xs text-muted">Unit {row.unitNumber} · {row.months} bulan · {row.nightsSold} malam terjual</p></> },
        ...COLUMNS.map(([label, pick]) => ({ label, render: (row: Recap & { id: string }) => row.id === 'total' ? <b className="tabular-nums">{amount(total(pick))}</b> : <span className="tabular-nums">{amount(pick(row))}</span> })),
      ]} />
    </QueryState>
  </Card>;
}

export function SettingsTab() {
  const toast = useToast();
  const settings = useResource<{ ownerShare: { statementDay: number; payoutDay: number; negative: string } }>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', { ownerShare: { statementDay: NumberField(form, 'statementDay'), payoutDay: NumberField(form, 'payoutDay'), negative: Text(form, 'negative') } }), () => toast('Pengaturan bagi hasil disimpan'));
  const value = settings.data?.ownerShare;
  return <Card title="Pengaturan"><QueryState pending={settings.isPending} error={settings.error}>{value && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
    <label>Draf laporan dibuat tiap tanggal<input name="statementDay" type="number" required min={1} max={28} defaultValue={value.statementDay} /></label>
    <label>Ingatkan pembayaran mulai tanggal<input name="payoutDay" type="number" required min={1} max={28} defaultValue={value.payoutDay} /></label>
    <label className="md:col-span-2">Kalau hasil satu bulan minus<select name="negative" defaultValue={value.negative}><option value="CARRY_FORWARD">Potong dari laporan bulan berikutnya</option><option value="INVOICE">Tagihkan langsung ke pemilik</option></select></label>
  </Form>}</QueryState></Card>;
}
