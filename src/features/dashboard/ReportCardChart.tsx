import { Empty, ErrorState } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { UNIT_STATUS } from '@/lib/format';
import type { Period } from '@/lib/period';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { COMPLAINT_CATEGORIES } from '@/features/frontoffice/labels';
import { MAINTENANCE_CATEGORIES } from '@/features/operations/labels';
import { CONDITION_COLORS, CONDITIONS } from '@/features/assets/labels';
import { INCIDENT_TYPES } from '@/features/security/labels';
import { fetchReport } from '@/features/reports/DetailReports';
import { ChartBody, Legend } from '@/features/reports/ReportCharts';
import { DETAIL_REPORTS, reportChart, SCAN_COLORS, SCAN_CONDITION, type ReportChart, type ReportRow } from '@/features/reports/reportDefinitions';

interface Donut { kind: 'donut'; title: string; unit: string; by: (row: ReportRow) => string | null | undefined; parts: { key: string; label: string; color: string }[] }
interface CardChart { report: string; chart: ReportChart | Donut }

const parts = (labels: Record<string, string>, colors: Record<string, string>) => Object.entries(labels).map(([key, label]) => ({ key, label, color: colors[key] ?? '--gry' }));
const count = (title: string, by: (row: ReportRow) => string | null | undefined): ReportChart => ({ kind: 'rank', title, by });

/** Grafik tiap kartu, menurut alamat laporannya. Pilihan pertama yang boleh dilihat user yang dipakai. */
const CARD_CHARTS: Record<string, CardChart[]> = {
  '/laporan': [{ report: 'transactions', chart: { kind: 'trend', title: 'Uang sewa diterima menurut tanggal', at: (row) => row.date, as: 'money', only: (row) => row.type !== 'DEPOSIT', series: [{ label: 'Uang sewa', color: '--pri', value: (row) => row.amount ?? 0 }] } }],
  '/laporan/keuangan': [{ report: 'receivables', chart: reportChart('receivables', 0) }],
  '/laporan/keuangan-gedung': [{ report: 'cashflow', chart: { ...reportChart('cashflow', 0), title: 'Uang masuk dan keluar menurut tanggal' } }],
  '/laporan/booking': [
    { report: 'sold', chart: { kind: 'trend', title: 'Booking baru menurut tanggal dibuat', at: (row) => row.createdAt } },
    { report: 'bookings', chart: { kind: 'trend', title: 'Semua booking menurut tanggal mulai sewa', at: (row) => row.startDate?.slice(0, 10) } },
  ],
  '/laporan/unit': [{ report: 'occupancy', chart: { kind: 'donut', title: 'Status unit hari ini', unit: 'unit', by: (row) => row.unitStatus, parts: Object.entries(UNIT_STATUS).map(([key, value]) => ({ key, ...value })) } }],
  '/laporan/penyewa': [{ report: 'visitors', chart: { kind: 'trend', title: 'Kunjungan tamu menurut tanggal', at: (row) => row.arrivedAt } }],
  '/laporan/kinerja': [{ report: 'staff', chart: reportChart('staff', 0) }],
  '/laporan/maintenance': [{ report: 'maintenance', chart: count('Pekerjaan per kategori', (row) => MAINTENANCE_CATEGORIES[row.category ?? 'GENERAL'] ?? row.category) }],
  '/laporan/aset': [{ report: 'assets', chart: { kind: 'donut', title: 'Kondisi aset saat ini', unit: 'aset', by: (row) => (row.assetStatus === 'ACTIVE' ? row.condition : null), parts: parts(CONDITIONS, CONDITION_COLORS) } }],
  '/laporan/komplain': [{ report: 'complaints', chart: count('Komplain per kategori', (row) => COMPLAINT_CATEGORIES[row.category ?? ''] ?? row.category) }],
  '/laporan/fasilitas': [{ report: 'facilities', chart: reportChart('facilities', 1) }],
  '/laporan/patroli': [{ report: 'patrol-scans', chart: { kind: 'donut', title: 'Hasil pemeriksaan titik patroli', unit: 'kali', by: (row) => row.scanCondition, parts: parts(SCAN_CONDITION, SCAN_COLORS) } }],
  '/laporan/keamanan': [{ report: 'incidents', chart: count('Kejadian per jenis', (row) => INCIDENT_TYPES[row.type ?? ''] ?? row.type) }],
  '/laporan/parkir': [{ report: 'parking', chart: { ...reportChart('parking', 0), title: 'Pendapatan parkir menurut tanggal' } }],
};

const R = 42;
const ROUND = 2 * Math.PI * R;
/** Bagian dari keseluruhan. Jumlah tiap bagian ditulis di legenda, jadi tidak bergantung pada warna. */
function DonutChart({ chart, rows }: { chart: Donut; rows: ReportRow[] }) {
  const list = chart.parts.map((part) => ({ ...part, count: rows.filter((row) => chart.by(row) === part.key).length })).filter((part) => part.count);
  const total = list.reduce((sum, part) => sum + part.count, 0);
  if (!total) return <Empty>Belum ada data.</Empty>;
  const gap = list.length > 1 ? 2 : 0;
  let offset = 0;
  return <div className="donut">
    <svg viewBox="0 0 100 100" role="img" aria-label={`${chart.title}: ${list.map((part) => `${part.label} ${part.count}`).join(', ')}`}>
      <g transform="rotate(-90 50 50)" fill="none" strokeWidth="13">{list.map((part) => {
        const length = part.count / total * ROUND;
        const start = offset;
        offset += length;
        return <circle key={part.key} cx="50" cy="50" r={R} stroke={`var(${part.color})`} strokeDasharray={`${Math.max(1, length - gap)} ${ROUND}`} strokeDashoffset={-start}>
          <title>{`${part.label}: ${part.count} ${chart.unit} (${Math.round(part.count / total * 100)}%)`}</title></circle>;
      })}</g>
      <text x="50" y="51" className="donut-total">{total.toLocaleString('id-ID')}</text><text x="50" y="63" className="donut-unit">{chart.unit}</text>
    </svg>
    <ul>{list.map((part) => <li key={part.key}><span className="dot" style={{ background: `var(${part.color})` }} /><span>{part.label}</span><b>{part.count.toLocaleString('id-ID')}</b></li>)}</ul>
  </div>;
}

export function ReportCardChart({ page, range, propertyId }: { page: string; range: Period; propertyId: string }) {
  const { user, can } = useAuth();
  const find = (key: string) => DETAIL_REPORTS.find((row) => row.key === key)!;
  const { report: key, chart } = CARD_CHARTS[page]!.find((option) => can(find(option.report).permission))!;
  const period = find(key).scope === 'period' ? range : undefined;
  // Alamat dan kunci cache sama dengan DetailReports, jadi popup langsung terisi.
  const path = `/reports/${key}?${new URLSearchParams({ ...period, ...(propertyId ? { propertyId } : {}) })}`;
  const { data, error, isPending } = useQuery({ queryKey: ['resource', path], queryFn: () => fetchReport(key, path), placeholderData: keepPreviousData });
  const rows = data?.rows ?? [];
  const series = chart.kind !== 'donut' ? chart.series ?? [] : [];
  return <div className="report-card-chart">
    <div className="report-card-caption"><span>{chart.title}</span>{chart.kind !== 'donut' && <Legend series={series} />}</div>
    {isPending ? <div className="chart-wait" aria-label="Memuat grafik" /> : error ? <ErrorState error={error} />
      : chart.kind === 'donut' ? <DonutChart chart={chart} rows={rows} />
        : <ChartBody compact chart={chart} rows={rows} range={period} timeZone={user?.company?.timezone ?? 'Asia/Jakarta'} />}
  </div>;
}
