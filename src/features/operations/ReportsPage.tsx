'use client';

import { useState } from 'react';
import { Card, PageHeader } from '@/components/ui';
import { DataTable, QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';

const availableReports = [
  { key: 'bookings', label: 'Booking', permission: 'report.operational' },
  { key: 'check-ins', label: 'Check-in', permission: 'report.operational' },
  { key: 'check-outs', label: 'Check-out', permission: 'report.operational' },
  { key: 'invoices', label: 'Invoice', permission: 'report.financial' },
  { key: 'outstanding', label: 'Tagihan terbuka', permission: 'report.financial' },
  { key: 'rental-revenue', label: 'Pendapatan sewa', permission: 'report.financial' },
];
type ReportRow = { id: string; code?: string; number?: string; status: string; startDate?: string; dueDate?: string; total: number; count?: number };

export function ReportsPage() {
  const { can } = useAuth();
  const reports = availableReports.filter((report) => can(report.permission));
  const [key, setKey] = useState(reports[0]?.key ?? '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const { data, error, isPending } = useResource<ReportRow[]>(`/reports/${key}?${params}`, !!key);
  const rows = data ?? [];

  return <><PageHeader title="Laporan" />
    <Card title="Periode laporan">
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <label>Jenis laporan<select value={key} onChange={(event) => setKey(event.target.value)}>{reports.map((report) => <option key={report.key} value={report.key}>{report.label}</option>)}</select></label>
        <label>Dari<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Sampai<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      <QueryState pending={isPending} error={error}>
        {key === 'rental-revenue' ? <p className="text-xl font-semibold">{rp(rows[0]?.total)} · {rows[0]?.count ?? 0} pembayaran terverifikasi</p>
          : <DataTable rows={rows} columns={[
            { label: 'Dokumen', render: (row) => row.code ?? row.number },
            { label: 'Tanggal', render: (row) => (row.startDate ?? row.dueDate)?.slice(0, 10) },
            { label: 'Status', render: (row) => row.status }, { label: 'Total', render: (row) => rp(row.total) },
          ]} />}
      </QueryState>
    </Card>
  </>;
}
