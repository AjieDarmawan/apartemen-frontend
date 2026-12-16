'use client';

import { useQuery } from '@tanstack/react-query';
import { get } from '../../lib/api';
import { rp } from '../../lib/format';
import { ErrorState, Loading, PageHeader } from '../../components/ui';
import type { Plan } from './types';

export function PlansPage() {
  const q = useQuery({ queryKey: ['plans'], queryFn: () => get<Plan[]>('/platform/plans').then((r) => r.data) });
  return (
    <>
      <PageHeader title="Paket & subscription" subtitle="Kuota unit & user per paket. Edit paket, upgrade/downgrade di M1." />
      {q.isLoading && <Loading />}{q.error && <ErrorState error={q.error} />}
      <div className="grid g4">
        {q.data?.map((p) => (
          <section key={p.id} className={`card plan${p.name === 'Growth' ? ' hl' : ''}`}>
            <h2>{p.name}</h2>
            <b className="price">{p.priceMonthly ? rp(p.priceMonthly) : 'Custom'}</b>
            <span className="sub">{p.priceMonthly ? 'per bulan' : 'hubungi sales'}</span>
            <div className="sub"><b style={{ color: 'var(--ink)' }}>{p.unitQuota ?? 'Custom'}</b> unit · <b style={{ color: 'var(--ink)' }}>{p.userQuota ?? 'Custom'}</b> user</div>
            <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <div className="sub">{p.subscriptions} pelanggan</div>
          </section>
        ))}
      </div>
    </>
  );
}
