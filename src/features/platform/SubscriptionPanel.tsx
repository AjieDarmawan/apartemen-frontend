'use client';

import { useState } from 'react';
import { post } from '../../lib/api';
import { fd, rp } from '../../lib/format';
import { Chip, ErrorState, useToast } from '../../components/ui';
import { DataTable, QueryState, useResource, useWrite } from '../../components/Workspace';
import type { CompanyRow, Plan, Subscription } from './types';

const STATUS: Record<Subscription['status'], { label: string; color: string }> = {
  TRIAL: { label: 'Trial', color: '--amb' }, ACTIVE: { label: 'Aktif', color: '--grn' },
  EXPIRED: { label: 'Berakhir', color: '--red' }, CANCELLED: { label: 'Diganti', color: '--gry' },
};

/** Perpanjang, ganti paket / kuota unit khusus, dan riwayat subscription satu company. */
export function SubscriptionPanel({ company }: { company: CompanyRow }) {
  const toast = useToast();
  const history = useResource<Subscription[]>(`/platform/companies/${company.id}/subscriptions`);
  const plans = useResource<Plan[]>('/platform/plans');
  const current = history.data?.find((s) => s.status !== 'CANCELLED');

  const [months, setMonths] = useState(1);
  const [planId, setPlanId] = useState('');
  const [customQuota, setCustomQuota] = useState<string>();
  const [reason, setReason] = useState('');
  const selectedPlan = planId || current?.planId || '';
  const quotaValue = customQuota ?? (current?.customUnitQuota?.toString() ?? '');

  const renew = useWrite(() => post<{ endsAt: string }>(`/platform/subscriptions/${current!.id}/renew`, { months }),
    (r) => toast(`Subscription diperpanjang sampai ${fd(r.data.endsAt, true)}`));
  const change = useWrite(() => post(`/platform/subscriptions/${current!.id}/change-plan`, {
    planId: selectedPlan, customUnitQuota: quotaValue ? Number(quotaValue) : null, reason: reason || undefined,
  }), () => { toast('Paket diperbarui'); setPlanId(''); setCustomQuota(undefined); setReason(''); });

  const canChange = current && (current.status === 'TRIAL' || current.status === 'ACTIVE');
  const options = plans.data?.filter((p) => p.isActive || p.id === current?.planId) ?? [];

  return (
    <section className="space-y-3">
      <h3>Subscription</h3>
      <QueryState pending={history.isPending} error={history.error}>
        {current ? <>
          <div className="rcpt"><dl>
            <dt>Berlaku</dt><dd>{current.plan} <Chip color={STATUS[current.status].color}>{STATUS[current.status].label}</Chip></dd>
            <dt>Periode</dt><dd>{fd(current.startsAt, true)} – {fd(current.endsAt, true)}</dd>
            <dt>Kuota</dt><dd>{current.unitQuota ?? 'Tanpa batas'} unit{current.customUnitQuota != null && ' (khusus)'} · {current.userQuota ?? 'Tanpa batas'} user</dd>
            <dt>Pemakaian</dt><dd>{company.usage.units} unit · {company.usage.users} user aktif</dd>
          </dl></div>

          <div className="grid g2">
            <div className="space-y-2">
              <label>Perpanjang
                <select value={months} onChange={(e) => setMonths(Number(e.target.value))}>
                  {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} bulan</option>)}
                </select>
              </label>
              <p className="note">{current.status === 'TRIAL' ? 'Trial akan diubah menjadi subscription aktif (berbayar).' : 'Dihitung dari tanggal berakhir, atau dari hari ini bila sudah lewat.'}</p>
              <button className="btn" aria-busy={renew.isPending} disabled={renew.isPending} onClick={() => renew.mutate(undefined)}>{renew.isPending ? 'Memproses…' : 'Perpanjang'}</button>
              {renew.error && <ErrorState error={renew.error} />}
            </div>

            <div className="space-y-2">
              <label>Paket
                <select value={selectedPlan} onChange={(e) => setPlanId(e.target.value)} disabled={!canChange}>
                  {options.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.unitQuota ?? '∞'} unit · {p.priceMonthly ? rp(p.priceMonthly) : 'custom'}</option>)}
                </select>
              </label>
              <label>Kuota unit khusus (kosong = ikut paket)
                <input type="number" min={1} value={quotaValue} onChange={(e) => setCustomQuota(e.target.value)} disabled={!canChange} />
              </label>
              <label>Alasan (audit log)<input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} disabled={!canChange} /></label>
              <p className="note">{canChange ? 'Paket baru berlaku hari ini dan melanjutkan periode yang sama. Ditolak bila pemakaian melebihi kuota baru.' : 'Perpanjang dulu subscription yang sudah berakhir.'}</p>
              <button className="btn p" aria-busy={change.isPending} disabled={!canChange || change.isPending} onClick={() => change.mutate(undefined)}>{change.isPending ? 'Memproses…' : 'Simpan paket'}</button>
              {change.error && <ErrorState error={change.error} />}
            </div>
          </div>
        </> : <p className="note">Perusahaan ini belum memiliki subscription.</p>}

        {(history.data?.length ?? 0) > 1 && <details>
          <summary>Riwayat subscription</summary>
          <DataTable rows={history.data ?? []} columns={[
            { label: 'Paket', render: (s) => s.plan },
            { label: 'Periode', render: (s) => `${fd(s.startsAt, true)} – ${fd(s.endsAt, true)}` },
            { label: 'Kuota unit', render: (s) => s.unitQuota ?? '∞' },
            { label: 'Status', render: (s) => <Chip color={STATUS[s.status].color}>{STATUS[s.status].label}</Chip> },
          ]} />
        </details>}
      </QueryState>
    </section>
  );
}
