'use client';

import { useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BedDouble, CalendarCheck, Download, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { Card, Empty, Kpi } from '@/components/ui';
import { QueryState, useResource } from '@/components/Workspace';
import { INVOICE_TYPES, PAYMENT_METHODS } from '@/features/finance/labels';
import { RENT_TYPES } from '@/features/bookings/types';
import { get } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { downloadCsv } from '@/lib/csv';
import { fd, rp } from '@/lib/format';
import { defaultPeriod, todayIn } from '@/lib/period';
import { PeriodFilter } from './PeriodFilter';
import { pointLabel, RevenueChart, type RevenuePoint } from './RevenueChart';

interface Bucket { key: string; label: string; count: number; nights: number; amount: number }
interface SalesReportData {
  period: { from: string; to: string; days: number; groupBy: 'day' | 'month' };
  previousPeriod: { from: string; to: string };
  summary: { revenue: number; transactions: number; deposits: number; bookings: number; bookingValue: number; average: number; occupiedNights: number; availableNights: number; occupancy: number };
  previous: { revenue: number; transactions: number; bookings: number };
  series: RevenuePoint[];
  byMethod: Bucket[]; byType: Bucket[]; topUnits: Bucket[]; topUnitTypes: Bucket[]; rentTypes: Bucket[]; topGuests: Bucket[];
}

function change(now: number, before: number) {
  if (!before) return now ? 'periode sebelumnya kosong' : 'sama dengan periode sebelumnya';
  const percent = Math.round((now - before) / before * 100);
  return percent === 0 ? 'sama dengan periode sebelumnya' : `${percent > 0 ? '▲' : '▼'} ${Math.abs(percent)}% dari periode sebelumnya`;
}

/** Daftar berperingkat: nama, batang sebanding nilainya, lalu angkanya. */
function Ranking({ rows, value, figure, note }: { rows: Bucket[]; value: (row: Bucket) => number; figure: (row: Bucket) => ReactNode; note: (row: Bucket) => ReactNode }) {
  if (!rows.length) return <Empty>Belum ada data pada periode ini.</Empty>;
  const largest = Math.max(1, ...rows.map(value));
  return <ol className="ranking">{rows.map((row) => <li key={row.key}>
    <div><span>{row.label}</span><b>{figure(row)}</b></div>
    <i aria-hidden><u style={{ width: `${value(row) / largest * 100}%` }} /></i>
    <small>{note(row)}</small>
  </li>)}</ol>;
}

const named = (rows: Bucket[], labels: Record<string, string>) => rows.map((row) => ({ ...row, label: labels[row.key] ?? row.key }));

export function SalesReport() {
  const { user, can } = useAuth();
  const [today] = useState(() => todayIn(user?.company?.timezone));
  const [range, setRange] = useState(() => defaultPeriod(today));
  const [propertyId, setPropertyId] = useState('');
  const [table, setTable] = useState(false);
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const valid = !!range.from && !!range.to && range.from <= range.to;
  const path = `/reports/sales?${new URLSearchParams({ ...range, ...(propertyId ? { propertyId } : {}) })}`;
  const { data, error, isPending, isPlaceholderData } = useQuery({
    queryKey: ['resource', path], queryFn: async () => (await get<SalesReportData>(path)).data, enabled: valid, placeholderData: keepPreviousData,
  });
  const methods = named(data?.byMethod ?? [], PAYMENT_METHODS);
  const types = named(data?.byType ?? [], INVOICE_TYPES);
  const rents = named(data?.rentTypes ?? [], RENT_TYPES);
  const revenue = data?.summary.revenue ?? 0;
  const share = (row: Bucket) => `${revenue ? Math.round(row.amount / revenue * 100) : 0}% · ${row.count} transaksi`;
  const sold = (row: Bucket) => `${row.nights} malam · ${rp(row.amount)}`;
  const count = (row: Bucket) => `${row.count} booking`;

  const exportCsv = () => {
    if (!data) return;
    const section = (title: string, rows: Bucket[], unit: string) => [[], [title], ['Nama', unit, 'Malam', 'Nilai (Rp)'], ...rows.map((row) => [row.label, row.count, row.nights, row.amount])];
    const money = (title: string, rows: Bucket[]) => [[], [title], ['Nama', 'Transaksi', 'Nilai (Rp)'], ...rows.map((row) => [row.label, row.count, row.amount])];
    downloadCsv(`laporan-penjualan_${data.period.from}_${data.period.to}.csv`, [
      ['Laporan penjualan', user?.company?.name], ['Periode', data.period.from, data.period.to],
      ['Properti', properties.data?.find((row) => row.id === propertyId)?.name ?? 'Semua'], [],
      ['Pendapatan (tanpa deposit)', revenue], ['Transaksi', data.summary.transactions], ['Rata-rata per transaksi', data.summary.average],
      ['Deposit diterima', data.summary.deposits], ['Booking baru', data.summary.bookings], ['Nilai booking baru', data.summary.bookingValue],
      ['Tingkat hunian (%)', data.summary.occupancy.toLocaleString('id-ID')], [],
      ['Pendapatan per periode'], ['Tanggal', 'Transaksi', 'Pendapatan (Rp)'], ...data.series.map((row) => [row.date, row.transactions, row.revenue]),
      ...money('Metode pembayaran', methods), ...money('Jenis tagihan', types),
      ...section('Unit paling banyak dibooking', data.topUnits, 'Booking'), ...section('Tipe unit paling banyak dibooking', data.topUnitTypes, 'Booking'),
      ...section('Jenis sewa', rents, 'Booking'), ...section('Penyewa teratas', data.topGuests, 'Booking'),
    ]);
  };

  return <>
    <PeriodFilter range={range} onRange={setRange} propertyId={propertyId} onProperty={setPropertyId}>
      <button type="button" className="btn" disabled={!data || isPlaceholderData} onClick={exportCsv}><Download size={16} />Unduh CSV (Excel)</button>
    </PeriodFilter>
    {!valid ? <Card><Empty>Pilih tanggal mulai dan selesai yang benar.</Empty></Card> : <QueryState pending={isPending} error={error}>
      {data && <div className={isPlaceholderData ? 'report-body stale' : 'report-body'} aria-busy={isPlaceholderData}>
        <div className="kpis report-kpis">
          <Kpi label="Pendapatan sewa" value={rp(revenue)} sub={change(revenue, data.previous.revenue)} icon={TrendingUp} />
          <Kpi label="Transaksi" value={data.summary.transactions} sub={`rata-rata ${rp(data.summary.average)}`} icon={Receipt} />
          <Kpi label="Booking baru" value={data.summary.bookings} sub={change(data.summary.bookings, data.previous.bookings)} icon={CalendarCheck} />
          <Kpi label="Tingkat hunian" value={`${data.summary.occupancy.toLocaleString('id-ID')}%`} sub={`${data.summary.occupiedNights} dari ${data.summary.availableNights} malam dihuni`} icon={BedDouble} />
          <Kpi label="Deposit diterima" value={rp(data.summary.deposits)} sub="titipan, bukan pendapatan" icon={Wallet} />
        </div>
        <Card title={`Grafik pendapatan per ${data.period.groupBy === 'month' ? 'bulan' : 'hari'}`}
          subtitle={`${fd(data.period.from, true)} – ${fd(data.period.to, true)} · pembayaran terverifikasi, tanpa deposit`}
          actions={<button type="button" className="btn s" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Lihat grafik' : 'Lihat tabel'}</button>}>
          {table ? <div className="max-h-96 overflow-auto"><table className="w-full text-left">
            <thead><tr><th scope="col">Tanggal</th><th scope="col">Transaksi</th><th scope="col">Pendapatan</th></tr></thead>
            <tbody>{data.series.map((row) => <tr key={row.date}><td>{pointLabel(row.date, true)}</td><td>{row.transactions}</td><td className="tabular-nums">{rp(row.revenue)}</td></tr>)}</tbody>
          </table></div>
            : revenue === 0 ? <Empty>Belum ada pembayaran terverifikasi pada periode ini.</Empty> : <RevenueChart points={data.series} />}
        </Card>
        <div className="report-grid">
          <Card title="Unit paling banyak dibooking" subtitle="Menurut jumlah booking baru"><Ranking rows={data.topUnits} value={(row) => row.count} figure={count} note={sold} /></Card>
          <Card title="Tipe unit paling banyak dibooking" subtitle="Menurut jumlah booking baru"><Ranking rows={data.topUnitTypes} value={(row) => row.count} figure={count} note={sold} /></Card>
          <Card title="Metode pembayaran" subtitle="Dari pendapatan yang diterima"><Ranking rows={methods} value={(row) => row.amount} figure={(row) => rp(row.amount)} note={share} /></Card>
          <Card title="Jenis tagihan" subtitle="Dari pendapatan yang diterima"><Ranking rows={types} value={(row) => row.amount} figure={(row) => rp(row.amount)} note={share} /></Card>
          <Card title="Booking menurut jenis sewa" subtitle="Harian, mingguan, bulanan"><Ranking rows={rents} value={(row) => row.count} figure={count} note={sold} /></Card>
          <Card title="Penyewa teratas" subtitle="Menurut nilai booking"><Ranking rows={data.topGuests} value={(row) => row.amount} figure={(row) => rp(row.amount)} note={(row) => `${row.count} booking · ${row.nights} malam dihuni`} /></Card>
        </div>
        <p className="text-sm text-muted">Booking baru = booking yang dibuat pada tanggal terpilih dan sudah terkonfirmasi. Nilainya tanpa deposit, jadi bisa berbeda dari pendapatan yang sudah dibayar.</p>
      </div>}
    </QueryState>}
  </>;
}
