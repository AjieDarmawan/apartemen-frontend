'use client';

import Link from 'next/link';
import { ArrowUpRight, BedDouble, DoorOpen, LogIn, LogOut } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Card, ErrorState, Kpi, Loading, PageHeader } from '@/components/ui';
import { get } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, longDate, rp, UNIT_STATUS } from '@/lib/format';
import { VerticalBarChart } from './VerticalBarChart';

interface DashboardData {
  today: string;
  total: number;
  counts: Record<string, number>;
  schedule: { date: string; checkIns: number; checkOuts: number }[];
  expiringLeases: number;
  financial?: { billed: number; paid: number; balance: number };
}

function Overview({ data, canViewUnits }: { data: DashboardData; canViewUnits: boolean }) {
  const { today, total, counts, schedule, expiringLeases } = data;
  const occupied = counts.OCCUPIED ?? 0;
  const active = total - (counts.INACTIVE ?? 0);
  const occupancy = active ? Math.round(occupied / active * 100) : 0;
  const todaySchedule = schedule[0];

  const status = Object.entries(UNIT_STATUS).map(([key, { label, color }]) => ({
    label, bars: [{ name: label, count: counts[key] ?? 0, color }],
  }));

  const movements = schedule.map(({ date, checkIns, checkOuts }) => ({
    label: date === today ? 'Hari ini' : fd(date),
    highlight: date === today,
    bars: [
      { name: 'Check-in', count: checkIns, color: '--pri' },
      { name: 'Check-out', count: checkOuts, color: '--gry', striped: true },
    ],
  }));

  return <>
    {data.financial && <section className="owner-summary">
      <h2>Tagihan sewa jatuh tempo bulan ini</h2>
      <dl>
        <div><dt>Total tagihan</dt><dd>{rp(data.financial.billed)}</dd></div>
        <div><dt>Sudah dibayar</dt><dd>{rp(data.financial.paid)}</dd></div>
        <div><dt>Sisa tagihan</dt><dd>{rp(data.financial.balance)}</dd></div>
      </dl>
    </section>}
    <div className="kpis dashboard-kpis" aria-label="Ringkasan hari ini">
      <Kpi label="Total unit" value={total} sub={`${counts.AVAILABLE ?? 0} tersedia`} icon={DoorOpen} />
      <Kpi label="Unit terisi" value={occupied} sub={`${occupancy}% dari ${active} unit aktif`} icon={BedDouble} color="--vio" />
      <Kpi label="Check-in hari ini" value={todaySchedule?.checkIns ?? 0} icon={LogIn} />
      <Kpi label="Check-out hari ini" value={todaySchedule?.checkOuts ?? 0} icon={LogOut} color="--gry" />
    </div>
    <div className="dashboard-charts">
      <Card className="dashboard-schedule" title="Jadwal check-in dan check-out"
        subtitle={`${fd(today)} – ${fd(schedule.at(-1)?.date ?? today)}`}
        actions={<div className="bar-legend"><span>Check-in</span><span>Check-out</span></div>}>
        <VerticalBarChart label="Jumlah check-in dan check-out per hari" columns={movements} />
      </Card>
      <Card className="dashboard-status" title="Status unit" subtitle="Jumlah unit per status"
        actions={canViewUnits && <Link className="btn s" href="/unit">Lihat unit <ArrowUpRight size={15} aria-hidden /></Link>}>
        <VerticalBarChart label="Jumlah unit per status" columns={status} />
      </Card>
      <Card className="dashboard-attention" title="Perlu ditindaklanjuti" subtitle="Pekerjaan unit dan sewa berakhir">
        <VerticalBarChart label="Cleaning, maintenance, dan sewa yang berakhir dalam tujuh hari" columns={[
          { label: 'Cleaning', bars: [{ name: 'Cleaning', count: counts.CLEANING ?? 0, color: '--cya' }] },
          { label: 'Maintenance', bars: [{ name: 'Maintenance', count: counts.MAINTENANCE ?? 0, color: '--red' }] },
          { label: 'Sewa habis ≤ 7 hari', bars: [{ name: 'Sewa habis', count: expiringLeases ?? 0, color: '--amb' }] },
        ]} />
      </Card>
    </div>
  </>;
}

export function DashboardPage() {
  const { user, can } = useAuth();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['dashboard', 'operations'],
    queryFn: async () => (await get<DashboardData>('/dashboard/operations')).data,
    refetchInterval: 60_000,
  });

  return <div className="dashboard">
    <PageHeader title={can('report.financial') ? 'Kinerja properti' : 'Operasional harian'}
      actions={can('settings.manage') && <Link className="btn p" href="/harga">Kelola harga <ArrowUpRight size={16} /></Link>} subtitle={[user?.company?.name, data && longDate(data.today)].filter(Boolean).join(' · ')} />
    {isPending && <Loading />}
    {error && <ErrorState error={error} retry={() => refetch()} />}
    {data && <Overview data={data} canViewUnits={can('unit.view')} />}
  </div>;
}
