'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Download } from 'lucide-react';
import { Card, Chip, Empty } from '@/components/ui';
import { QueryState } from '@/components/Workspace';
import { get } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { downloadCsv } from '@/lib/csv';
import { fd, rp } from '@/lib/format';
import { defaultPeriod, shiftDate, todayIn, type Period } from '@/lib/period';
import { DETAIL_REPORTS, type ReportColumn, type ReportRow } from './reportDefinitions';
import { ReportCharts } from './ReportCharts';
import { PeriodFilter } from './PeriodFilter';

const STEP = 100;

/** Baris satu laporan. Dipakai juga oleh dashboard, dengan kunci cache ['resource', path] yang sama. */
export async function fetchReport(key: string, path: string) {
  const result = (await get<ReportRow[] | { rows: ReportRow[] }>(path)).data;
  return { key, rows: Array.isArray(result) ? result : result.rows };
}

/** Laporan dalam tab (bisa dibuka langsung lewat ?laporan=<key>); `keys` = laporan yang tampil di halaman submenu ini. */
export function DetailReports({ keys, start, initialRange, initialProperty = '' }: { keys: string[]; start?: string; initialRange?: Period; initialProperty?: string }) {
  const { user, can } = useAuth();
  const timeZone = user?.company?.timezone ?? 'Asia/Jakarta';
  const [today] = useState(() => todayIn(timeZone));
  const reports = keys.map((key) => DETAIL_REPORTS.find((report) => report.key === key)!).filter((report) => report && can(report.permission));
  const linked = useSearchParams().get('laporan');
  const requested = start ?? linked;
  const past = initialRange ?? defaultPeriod(today);
  const first = reports.find((report) => report.key === requested) ?? reports[0];
  const [key, setKey] = useState(first?.key);
  const [range, setRange] = useState(() => (first?.upcoming ? { from: today, to: shiftDate(today, 29) } : past));
  const [propertyId, setPropertyId] = useState(initialProperty);
  const [search, setSearch] = useState('');
  const [choice, setChoice] = useState('');
  const [limit, setLimit] = useState(STEP);
  const report = reports.find((row) => row.key === key);
  const dated = report?.scope === 'period';
  const valid = !dated || (!!range.from && !!range.to && range.from <= range.to);
  const path = `/reports/${key}?${new URLSearchParams({ ...(dated ? range : {}), ...(propertyId ? { propertyId } : {}) })}`;
  const { data, error, isPending, isPlaceholderData } = useQuery({
    queryKey: ['resource', path], enabled: valid && !!report,
    queryFn: () => fetchReport(key!, path),
    placeholderData: keepPreviousData,
  });
  if (!report) return <Card><Empty>Anda tidak memiliki akses laporan.</Empty></Card>;

  // Data lama hanya dipakai selagi memuat bila laporannya sama; kolom tiap laporan berbeda.
  const all = data?.key === key ? data?.rows : undefined;
  const needle = search.trim().toLowerCase();
  const rows = (all ?? []).filter((row) => (!choice || !report.filter || row[report.filter.field] === choice)
    && (!needle || report.columns.some((column) => String(column.value(row) ?? '').toLowerCase().includes(needle))));
  const stamp = (value: string) => new Date(value).toLocaleString('id-ID', { timeZone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const numeric = (column: ReportColumn) => column.as === 'money' || column.as === 'number';

  const cell = (column: ReportColumn, row: ReportRow): ReactNode => {
    const value = column.value(row);
    if (value === null || value === undefined || value === '') return '—';
    if (column.color) return <Chip color={column.color(row) ?? '--gry'}>{value}</Chip>;
    switch (column.as) {
      case 'money': return rp(Number(value));
      case 'number': return Number(value).toLocaleString('id-ID');
      case 'day': return fd(String(value).slice(0, 10), true);
      case 'stamp': return stamp(String(value));
      case 'booking': return <Link href={`/booking/${row.booking?.id ?? row.id}`} className="font-bold underline-offset-2 hover:underline">{value}</Link>;
      case 'map': return <a className="underline underline-offset-2" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${value}`}>Lihat peta{row.accuracyM ? ` ±${row.accuracyM} m` : ''}</a>;
      default: return value;
    }
  };
  const plain = (column: ReportColumn, row: ReportRow) => {
    const value = column.value(row);
    if (column.as === 'day') return String(value ?? '').slice(0, 10);
    if (column.as === 'stamp') return value ? new Date(value).toLocaleString('sv-SE', { timeZone }).slice(0, 16) : '';
    return typeof value === 'number' && !Number.isInteger(value) ? value.toLocaleString('id-ID') : value;
  };
  const totals = report.totals.map(({ label, value, as }) => ({ label, amount: value(rows), as }));
  const exportCsv = () => downloadCsv(`laporan-${report.key}_${dated ? `${range.from}_${range.to}` : today}.csv`, [
    [`Laporan ${report.label}`, user?.company?.name], dated ? ['Periode', range.from, range.to] : ['Posisi per', today],
    ...(choice && report.filter ? [[report.filter.label, report.filter.options[choice]]] : []), ...(needle ? [['Pencarian', search.trim()]] : []), [],
    report.columns.map((column) => column.label), ...rows.map((row) => report.columns.map((column) => plain(column, row))),
    [], ['Jumlah baris', rows.length], ...totals.map(({ label, amount }) => [label, amount]),
  ]);
  const pick = (next: string) => {
    const target = reports.find((row) => row.key === next);
    // Laporan ke depan dan laporan lampau punya periode bawaan yang berbeda.
    if (target && !!target.upcoming !== !!report.upcoming) setRange(target.upcoming ? { from: today, to: shiftDate(today, 29) } : past);
    setKey(next); setSearch(''); setChoice(''); setLimit(STEP);
  };

  return <>
    {reports.length > 1 && <div className="tabs report-tabs" role="group" aria-label="Jenis laporan">{reports.map((row) =>
      <button key={row.key} type="button" className={row.key === key ? 'on' : ''} aria-pressed={row.key === key} onClick={() => pick(row.key)}>{row.label}</button>)}</div>}
    <PeriodFilter range={dated ? range : undefined} onRange={setRange} propertyId={propertyId} onProperty={setPropertyId}>
      {report.filter && <label>{report.filter.label}<select value={choice} onChange={(event) => setChoice(event.target.value)}>
        <option value="">Semua</option>{Object.entries(report.filter.options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>}
      <label>Cari<input type="search" placeholder="Penyewa, unit, nomor…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <button type="button" className="btn" disabled={!rows.length || isPlaceholderData} onClick={exportCsv}><Download size={16} />Unduh CSV (Excel)</button>
    </PeriodFilter>
    {report.charts && valid && rows.length > 0 && <div className={isPlaceholderData ? 'report-body stale' : 'report-body'}><ReportCharts charts={report.charts} rows={rows} range={dated ? range : undefined} timeZone={timeZone} /></div>}
    <Card title={report.label} subtitle={report.about}>
      {!valid ? <Empty>Pilih tanggal mulai dan selesai yang benar.</Empty> : <QueryState pending={isPending || (!all && !error)} error={error}>
        <div className={isPlaceholderData ? 'report-body stale' : 'report-body'} aria-busy={isPlaceholderData}>
          <dl className="report-totals">
            <div><dt>Jumlah baris</dt><dd>{rows.length.toLocaleString('id-ID')}</dd></div>
            {totals.map(({ label, amount, as }) => <div key={label}><dt>{label}</dt><dd>{as === 'money' ? rp(amount) : amount.toLocaleString('id-ID')}</dd></div>)}
          </dl>
          {!rows.length ? <Empty>{all?.length ? 'Tidak ada data yang cocok dengan pencarian.' : 'Belum ada data.'}</Empty> : <div className="report-table" tabIndex={0} role="region" aria-label={`Tabel ${report.label}`}><table>
            <thead><tr>{report.columns.map((column) => <th key={column.label} scope="col" className={numeric(column) ? 'n' : ''}>{column.label}</th>)}</tr></thead>
            <tbody>{rows.slice(0, limit).map((row) => <tr key={row.id}>{report.columns.map((column) => <td key={column.label} className={numeric(column) ? 'n' : ''}>{cell(column, row)}</td>)}</tr>)}</tbody>
          </table></div>}
          {rows.length > limit && <button type="button" className="btn justify-self-center" onClick={() => setLimit(limit + STEP)}>Tampilkan {Math.min(STEP, rows.length - limit)} baris lagi dari {rows.length - limit}</button>}
        </div>
      </QueryState>}
    </Card>
  </>;
}
