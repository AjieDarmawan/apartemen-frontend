import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Empty } from '@/components/ui';
import { QueryState } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { shiftDate, type Period } from '@/lib/period';
import { fetchReport } from '@/features/reports/DetailReports';
import { ReportCharts } from '@/features/reports/ReportCharts';
import { DETAIL_REPORTS, REPORT_PAGES, type ReportDefinition } from '@/features/reports/reportDefinitions';

/** Tab dashboard dan laporan di dalamnya. Semua laporan di DETAIL_REPORTS harus masuk salah satu tab. */
export const DASHBOARD_TABS: { key: string; label: string; reports: string[] }[] = [
  { key: 'keuangan', label: 'Keuangan', reports: ['transactions', 'cashflow', 'expenses', 'receivables', 'building-invoices', 'building-arrears', 'deposits', 'penalties', 'refunds'] },
  { key: 'sewa', label: 'Sewa & unit', reports: ['sold', 'occupancy', 'units', 'bookings', 'check-ins', 'check-outs', 'expiring'] },
  { key: 'layanan', label: 'Penyewa & layanan', reports: ['complaints', 'visitors', 'guests', 'facilities'] },
  { key: 'teknis', label: 'Maintenance & aset', reports: ['maintenance', 'assets'] },
  { key: 'keamanan', label: 'Keamanan & parkir', reports: ['incidents', 'patrol-scans', 'patrol-slots', 'patrols', 'parking'] },
  { key: 'petugas', label: 'Petugas', reports: ['staff'] },
];
export const reportsIn = (tab: string, can: (permission: string) => boolean) =>
  (DASHBOARD_TABS.find((row) => row.key === tab)?.reports ?? []).map((key) => DETAIL_REPORTS.find((report) => report.key === key)!).filter((report) => can(report.permission));

const pageOf = (key: string) => Object.entries(REPORT_PAGES).find(([, page]) => page.keys.includes(key))![0];

function ReportSection({ report, range, today, propertyId }: { report: ReportDefinition; range: Period; today: string; propertyId: string }) {
  const { user } = useAuth();
  const period = report.upcoming ? { from: today, to: shiftDate(today, 29) } : range;
  const path = `/reports/${report.key}?${new URLSearchParams({ ...(report.scope === 'period' ? period : {}), ...(propertyId ? { propertyId } : {}) })}`;
  const { data, error, isPending, isPlaceholderData } = useQuery({ queryKey: ['resource', path], queryFn: () => fetchReport(report.key, path), placeholderData: keepPreviousData });
  const rows = data?.rows ?? [];
  const note = report.scope === 'now' ? 'Data saat ini, tidak mengikuti tanggal' : report.upcoming ? '30 hari ke depan, tidak mengikuti tanggal' : null;
  return <section id={`laporan-${report.key}`} className="report-section" aria-labelledby={`judul-${report.key}`}>
    <header>
      <div><h2 id={`judul-${report.key}`}>{report.label}{note && <span className="chip">{note}</span>}</h2><p>{report.about}</p></div>
      <Link className="btn s" href={`/laporan/${pageOf(report.key)}?laporan=${report.key}`}>Lihat tabel <ArrowUpRight size={14} aria-hidden /></Link>
    </header>
    <QueryState pending={isPending} error={error}>
      {!rows.length ? <Empty>{note ? 'Belum ada data.' : 'Belum ada data pada periode ini.'}</Empty> : <div className={isPlaceholderData ? 'report-body stale' : 'report-body'} aria-busy={isPlaceholderData}>
        <dl className="report-totals">
          <div><dt>Jumlah baris data</dt><dd>{rows.length.toLocaleString('id-ID')}</dd></div>
          {report.totals.map(({ label, value, as }) => { const amount = value(rows); return <div key={label}><dt>{label}</dt><dd>{as === 'money' ? rp(amount) : amount.toLocaleString('id-ID')}</dd></div>; })}
        </dl>
        {report.charts && <ReportCharts charts={report.charts} rows={rows} range={report.scope === 'period' ? period : undefined} timeZone={user?.company?.timezone ?? 'Asia/Jakarta'} />}
      </div>}
    </QueryState>
  </section>;
}

/** Grafik semua laporan dalam satu tab dashboard, dengan perhitungan yang sama dengan menu Laporan. */
export function ReportSections({ tab, range, today, propertyId }: { tab: string; range: Period; today: string; propertyId: string }) {
  const { can } = useAuth();
  const reports = reportsIn(tab, can);
  return <>
    {reports.length > 1 && <nav className="dash-links report-jump" aria-label="Laporan di halaman ini">{reports.map((report) => <a key={report.key} href={`#laporan-${report.key}`}>{report.label}</a>)}</nav>}
    {reports.map((report) => <ReportSection key={report.key} report={report} range={range} today={today} propertyId={propertyId} />)}
  </>;
}
