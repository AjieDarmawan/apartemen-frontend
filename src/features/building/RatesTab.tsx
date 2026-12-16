'use client';

import { useState } from 'react';
import { Card, Chip, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { FEE_KINDS, RATE_BASIS, UTILITY_UNIT } from './labels';
import { usePropertyPicker } from './usePropertyPicker';

type Rate = { id: string; kind: string; basis: string; amount: number; fixedFee: number; effectiveFrom: string; current: boolean; upcoming: boolean };
const KINDS = ['IPL', 'SERVICE_CHARGE', 'SINKING_FUND', 'ELECTRICITY', 'WATER'];
const usage = (kind: string) => kind === 'ELECTRICITY' || kind === 'WATER';
const price = (rate: Pick<Rate, 'kind' | 'basis' | 'amount'>) =>
  `${rp(rate.amount)} ${rate.basis === 'PER_M2' ? '/ m²' : rate.basis === 'PER_USAGE' ? `/ ${UTILITY_UNIT[rate.kind]}` : '/ unit'}`;

/** Tarif iuran & utilitas per properti. Perubahan tarif dicatat sebagai baris baru yang berlaku mulai tanggal tertentu. */
export function RatesTab() {
  const { can, user } = useAuth();
  const toast = useToast();
  const today = todayIn(user?.company?.timezone);
  const { propertyId, select } = usePropertyPicker();
  const rates = useResource<Rate[]>(`/building-rates?propertyId=${propertyId}`, !!propertyId);
  const [kind, setKind] = useState('IPL');
  const [formKey, setFormKey] = useState(0);
  const save = useWrite((form: FormData) => post('/building-rates', {
    propertyId, kind, basis: usage(kind) ? 'PER_USAGE' : Text(form, 'basis'), amount: NumberField(form, 'amount'),
    fixedFee: usage(kind) ? NumberField(form, 'fixedFee') : 0, effectiveFrom: Text(form, 'effectiveFrom'),
  }), () => { toast(`Tarif ${FEE_KINDS[kind]} disimpan`); setFormKey((key) => key + 1); });
  const current = (rates.data ?? []).filter((rate) => rate.current);

  return <div className="space-y-4">
    <Card title="Tarif berlaku" subtitle="Iuran dihitung per m² luas unit atau tetap per unit. Listrik dan air dihitung dari pemakaian meteran ditambah abonemen.">
      <div className="list-filters">{select}</div>
      <QueryState pending={!!propertyId && rates.isPending} error={rates.error}>
        <div className="grid gap-3 md:grid-cols-5">
          {KINDS.map((value) => {
            const rate = current.find((row) => row.kind === value);
            return <div key={value} className="rounded-panel border border-line p-3">
              <p className="text-xs text-muted">{FEE_KINDS[value]}</p>
              <p className="font-bold">{rate ? price(rate) : 'Belum diatur'}</p>
              {rate && rate.fixedFee > 0 && <p className="text-xs text-muted">+ abonemen {rp(rate.fixedFee)}</p>}
            </div>;
          })}
        </div>
        <h3 className="mb-2 mt-5 font-bold">Riwayat tarif</h3>
        <DataTable rows={rates.data ?? []} empty="Belum ada tarif" columns={[
          { label: 'Jenis', render: (row) => <b>{FEE_KINDS[row.kind]}</b> },
          { label: 'Tarif', render: (row) => <>{price(row)}{row.fixedFee > 0 && <p className="text-xs text-muted">abonemen {rp(row.fixedFee)}</p>}</> },
          { label: 'Berlaku mulai', render: (row) => fd(row.effectiveFrom, true) },
          { label: 'Status', render: (row) => row.current ? <Chip color="--grn">Berlaku</Chip> : row.upcoming ? <Chip color="--blu">Akan berlaku</Chip> : <Chip color="--gry">Lama</Chip> },
        ]} />
      </QueryState>
    </Card>
    {can('building.billing') && <Card title="Atur tarif" subtitle="Tarif lama tetap tersimpan; tagihan memakai tarif yang berlaku di awal bulan periodenya. Isi 0 untuk menghentikan iuran.">
      <Form key={formKey} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan tarif" disabled={!propertyId}>
        <label>Jenis<select value={kind} onChange={(event) => setKind(event.target.value)}>
          {KINDS.map((value) => <option key={value} value={value}>{FEE_KINDS[value]}</option>)}
        </select></label>
        {usage(kind)
          ? <label>Dasar hitung<input value={RATE_BASIS.PER_USAGE} disabled /></label>
          : <label>Dasar hitung<select name="basis" defaultValue="PER_M2">
            {['PER_M2', 'PER_UNIT'].map((value) => <option key={value} value={value}>{RATE_BASIS[value]}</option>)}
          </select></label>}
        <label>{usage(kind) ? `Tarif per ${UTILITY_UNIT[kind]} (Rp)` : 'Tarif (Rp)'}<input name="amount" type="number" required min={0} /></label>
        {usage(kind) && <label>Abonemen per bulan (Rp)<input name="fixedFee" type="number" min={0} defaultValue={0} /></label>}
        <label>Berlaku mulai<input name="effectiveFrom" type="date" required defaultValue={`${today.slice(0, 7)}-01`} /></label>
      </Form>
    </Card>}
  </div>;
}
