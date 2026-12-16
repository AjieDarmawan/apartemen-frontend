'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, CircleCheck, CreditCard, DoorOpen, Hourglass, PauseCircle } from 'lucide-react';
import { get } from '../../lib/api';
import { COMPANY_STATUS, fd, rp } from '../../lib/format';
import { Card, Chip, Empty, ErrorState, Kpi, Loading, PageHeader } from '../../components/ui';
import type { CompanyRow } from './types';

interface Dash { companies: number; byStatus: Record<string, number>; properties: number; units: number; mrr: number; expiringSoon: { id: string; name: string; plan: string; endsAt: string; status: string }[] }

export function PlatformDashboard() {
  const d = useQuery({ queryKey: ['platform-dash'], queryFn: () => get<Dash>('/platform/dashboard').then((r) => r.data) });
  const c = useQuery({ queryKey: ['companies'], queryFn: () => get<CompanyRow[]>('/platform/companies').then((r) => r.data) });
  return (
    <>
      <PageHeader title="Platform overview" subtitle={d.data ? `${d.data.companies} perusahaan pelanggan · ${d.data.units.toLocaleString('id-ID')} unit terdaftar` : undefined} />
      {d.isLoading && <Loading />}{d.error && <ErrorState error={d.error} />}
      {d.data && (
        <div className="kpis">
          <Kpi label="Perusahaan pelanggan" value={d.data.companies} icon={Building2} />
          <Kpi label="Tenant aktif" value={d.data.byStatus.ACTIVE ?? 0} color="--grn" icon={CircleCheck} />
          <Kpi label="Trial" value={d.data.byStatus.TRIAL ?? 0} color="--amb" icon={Hourglass} />
          <Kpi label="Suspended / nonaktif" value={(d.data.byStatus.SUSPENDED ?? 0) + (d.data.byStatus.INACTIVE ?? 0)} color="--red" icon={PauseCircle} />
          <Kpi label="Unit terdaftar" value={d.data.units.toLocaleString('id-ID')} sub={`${d.data.properties} properti`} icon={DoorOpen} />
          <Kpi label="MRR" value={rp(d.data.mrr)} sub="subscription aktif" color="--pri" icon={CreditCard} />
        </div>
      )}
      <div className="grid g21">
        <Card title="Penggunaan kuota unit" subtitle="Unit terdaftar dibanding kuota paket">
          {c.data?.filter((x) => x.subscription).map((x) => {
            const quota = x.subscription!.unitQuota;
            const pct = quota ? Math.min(100, (x.usage.units / quota) * 100) : 0;
            return (
              <div className="hb" key={x.id}><span title={x.name}>{x.code}</span>
                <div className="bar"><i style={{ width: `${pct}%`, ['--c' as string]: pct > 80 ? 'var(--red)' : 'var(--pri)' }} /></div>
                <span>{x.usage.units}/{quota ?? 'custom'}</span></div>
            );
          })}
        </Card>
        <Card title="Subscription akan berakhir" subtitle="30 hari ke depan">
          <div className="list">
            {d.data?.expiringSoon.map((x) => (
              <div className="li" key={x.id}><div className="t"><b>{x.name}</b><span>{x.plan} · berakhir {fd(x.endsAt, true)}</span></div><Chip color={COMPANY_STATUS[x.status]!.color}>{COMPANY_STATUS[x.status]!.label}</Chip></div>
            ))}
            {d.data && !d.data.expiringSoon.length && <Empty>Tidak ada</Empty>}
          </div>
        </Card>
      </div>
    </>
  );
}
