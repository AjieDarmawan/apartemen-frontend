'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui';
import { DataTable, QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';
import type { Row } from '@/lib/xlsx';
import { ExportButtons } from './ExportButtons';
import { ACCOUNT_TYPES, amount, monthName } from './shared';

type BudgetRow = { accountId: string; code: string; name: string; type: string; budget: number[]; actual: number[] };
type BudgetData = { year: number; budgets: { id: string; name: string }[]; rows: BudgetRow[] };
const INCOME = ['REVENUE', 'OTHER_INCOME'];
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toLocaleDateString('id-ID', { month: 'long', timeZone: 'UTC' }));

/** Anggaran dibanding realisasi, untuk satu bulan dan kumulatif sejak Januari. */
export function BudgetReport({ filters, params, label, today }: { filters: ReactNode; params: URLSearchParams; label: string; today: string }) {
  const year = params.get('year')!;
  const report = useResource<BudgetData>(`/accounting/reports/budget?${params}`);
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1);
  const d = report.data;
  const until = (values: number[]) => values.slice(0, month + 1).reduce((sum, value) => sum + value, 0);
  const figures = (row: Pick<BudgetRow, 'budget' | 'actual'>) => [row.budget[month]!, row.actual[month]!, until(row.budget), until(row.actual)] as const;
  const groups = Object.entries(ACCOUNT_TYPES).map(([type, title]) => ({ type, title, rows: (d?.rows ?? []).filter((row) => row.type === type) })).filter((group) => group.rows.length);
  const total = (rows: BudgetRow[], sign = (_row: BudgetRow) => 1) => rows.reduce<number[]>((sum, row) => figures(row).map((value, i) => sum[i]! + value * sign(row)), [0, 0, 0, 0]);
  const net = total(d?.rows ?? [], (row) => (INCOME.includes(row.type) ? 1 : -1));
  const used = (budget: number, actual: number) => (budget ? `${Math.round((actual / budget) * 100)}%` : '–');
  const rows: Row[] | undefined = d && [...groups.flatMap((group): Row[] => [[group.title], ...group.rows.map((row) => [row.code, row.name, ...figures(row), used(until(row.budget), until(row.actual))]), ['', `Total ${group.title.toLowerCase()}`, ...total(group.rows)]]), ['', 'Laba bersih', ...net]];
  const head = ['Kode', 'Akun', `Anggaran ${MONTHS[month]}`, `Realisasi ${MONTHS[month]}`, `Anggaran s.d. ${MONTHS[month]}`, `Realisasi s.d. ${MONTHS[month]}`, 'Terpakai'];
  const cells = (values: readonly number[], type?: string) => <>{values.map((value, i) => <td key={i} className="text-right tabular-nums">{type ? amount(value) : <b>{amount(value)}</b>}</td>)}
    {/* Beban di atas anggaran dan pendapatan di bawah target sama-sama perlu dilihat. */}
    <td className="text-right tabular-nums" style={type && values[2] && (INCOME.includes(type) ? values[3]! < values[2] : values[3]! > values[2]) ? { color: 'var(--red)' } : undefined}>{used(values[2]!, values[3]!)}</td></>;
  return <Card title="Realisasi anggaran" subtitle={d?.budgets.length ? `${label} · ${d.budgets.map((row) => row.name).join(', ')}` : label}
    actions={<ExportButtons name={`realisasi-anggaran-${year}-${month + 1}`} title={`Realisasi anggaran ${year}`} subtitle={`${label} · s.d. ${MONTHS[month]}`} head={head} rows={rows} />}>
    <div className="flex flex-wrap items-end gap-3">{filters}<div className="list-filters"><label>Bulan<select value={month} onChange={(event) => setMonth(Number(event.target.value))}>{MONTHS.map((name, i) => <option key={name} value={i}>{name}</option>)}</select></label></div></div>
    <QueryState pending={report.isPending} error={report.error}>{d && <>
      {!d.budgets.length && <p className="mb-3 text-sm text-muted">Belum ada anggaran {year} yang disetujui untuk pilihan ini. Susun di menu <Link href="/anggaran" className="underline">Anggaran</Link>.</p>}
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr><th scope="col">Akun</th>{head.slice(2).map((text) => <th key={text} scope="col" className="text-right">{text}</th>)}</tr></thead>
        {groups.map((group) => <tbody key={group.type}>
          <tr><th scope="rowgroup" colSpan={6}>{group.title}</th></tr>
          {group.rows.map((row) => <tr key={row.accountId}><td>{row.code} · {row.name}</td>{cells(figures(row), row.type)}</tr>)}
          <tr><th scope="row">Total</th>{cells(total(group.rows))}</tr>
        </tbody>)}
        <tbody>{groups.length ? <tr className="bg-[var(--soft)]"><th scope="row">Laba bersih</th>{cells(net)}</tr> : <tr><td colSpan={6} className="text-sm text-muted">Belum ada anggaran atau realisasi</td></tr>}</tbody>
      </table></div></>}</QueryState>
  </Card>;
}

type TaxData = {
  from: string; to: string; periods: { period: string; vatOut: number; vatIn: number; vatDue: number; wht23: number; wht42: number }[];
  rows: { kind: string; date: string; number: string; reference: string | null; partner: string; base: number; tax: number }[]; balances: { key: string; name: string; amount: number }[];
};
const KINDS: Record<string, string> = { VAT_OUT: 'PPN keluaran', VAT_IN: 'PPN masukan', WHT_23: 'PPh 23', WHT_4_2: 'PPh 4(2)' };

/** Rekap pajak per masa dan daftar dokumennya, bahan e-Faktur dan e-Bupot. */
export function TaxReport({ filters, params, enabled, label }: { filters: ReactNode; params: URLSearchParams; enabled: boolean; label: string }) {
  const { can } = useAuth();
  const report = useResource<TaxData>(`/accounting/reports/tax?${params}`, enabled);
  const [kind, setKind] = useState('');
  const d = report.data;
  const shown = (d?.rows ?? []).filter((row) => !kind || row.kind === kind);
  const cols: [keyof TaxData['periods'][number], string][] = [['vatOut', 'PPN keluaran'], ['vatIn', 'PPN masukan'], ['vatDue', 'PPN kurang (lebih) bayar'], ['wht23', 'PPh 23'], ['wht42', 'PPh 4(2)']];
  return <Card title="Rekap pajak" subtitle={`${label} · bahan laporan masa, bukan pengganti e-Faktur atau e-Bupot`}
    actions={<ExportButtons name={`rekap-pajak-${params.get('from')}-${params.get('to')}`} title="Rekap pajak" subtitle={`${label} · ${fd(params.get('from')!, true)} s.d. ${fd(params.get('to')!, true)}`}
      head={['Tanggal', 'Jenis', 'Nomor', 'No. mitra', 'Mitra', 'DPP', 'Pajak']} rows={d && shown.map((row) => [row.date, KINDS[row.kind], row.number, row.reference, row.partner, row.base, row.tax])} />}>
    {filters}
    <QueryState pending={enabled && report.isPending} error={report.error}>{d && <div className="space-y-5">
      {!d.rows.length && <p className="text-sm text-muted">Belum ada dokumen berpajak pada rentang ini.{can('accounting.settings') && <> Tarif dan PPN diatur di <Link href="/akuntansi?tab=pajak" className="underline">Akuntansi › Pajak</Link>.</>}</p>}
      {d.periods.length > 0 && <DataTable rows={d.periods.map((row) => ({ ...row, id: row.period }))} columns={[{ label: 'Masa', render: (row) => <b>{monthName(row.period)}</b> }, ...cols.map(([key, title]) => ({ label: title, render: (row: TaxData['periods'][number]) => <span className="tabular-nums">{amount(row[key] as number)}</span> }))]} />}
      {d.balances.length > 0 && <p className="text-sm text-muted">Saldo di buku besar per {fd(d.to, true)}: {d.balances.map((row) => `${row.name} ${amount(row.key === 'VAT_IN' ? -row.amount : row.amount)}`).join(' · ')}. Saldo berkurang saat pajaknya disetor dan dijurnal.</p>}
      {d.rows.length > 0 && <section><div className="list-filters"><label>Dokumen<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="">Semua jenis</option>{Object.entries(KINDS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label></div>
        <DataTable rows={shown.map((row) => ({ ...row, id: `${row.kind}${row.number}` }))} empty="Tidak ada dokumen jenis ini" columns={[
          { label: 'Tanggal', render: (row) => fd(row.date, true) }, { label: 'Dokumen', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{[KINDS[row.kind], row.reference].filter(Boolean).join(' · ')}</p></> }, { label: 'Mitra', render: (row) => row.partner },
          { label: 'DPP', render: (row) => <span className="tabular-nums">{amount(row.base)}</span> }, { label: 'Pajak', render: (row) => <span className="tabular-nums">{amount(row.tax)}</span> },
        ]} /></section>}
    </div>}</QueryState>
  </Card>;
}
