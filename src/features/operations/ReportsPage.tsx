'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { DetailReports } from '@/features/reports/DetailReports';
import { SalesReport } from '@/features/reports/SalesReport';

export function ReportsPage() {
  const { can } = useAuth();
  const sales = can('report.financial');
  const [tab, setTab] = useState<'sales' | 'detail'>(sales ? 'sales' : 'detail');
  return <><PageHeader title="Laporan" subtitle="Ringkasan penjualan dan rincian tiap transaksi, booking, unit, tagihan, dan deposit." />
    {sales && <div className="tabs" role="group" aria-label="Jenis laporan">
      <button type="button" className={tab === 'sales' ? 'on' : ''} aria-pressed={tab === 'sales'} onClick={() => setTab('sales')}>Penjualan & pendapatan</button>
      <button type="button" className={tab === 'detail' ? 'on' : ''} aria-pressed={tab === 'detail'} onClick={() => setTab('detail')}>Laporan detail</button>
    </div>}
    {tab === 'sales' ? <SalesReport /> : <DetailReports />}
  </>;
}
