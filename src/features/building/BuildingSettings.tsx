'use client';

import { useState } from 'react';
import { Card } from '@/components/ui';
import { Form, NumberField, QueryState, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';

type Values = { buildingDueDay: number; buildingLateFeeType: 'NONE' | 'PERCENT' | 'FIXED'; buildingLateFeeValue: number };

/** Jatuh tempo bawaan tagihan iuran dan denda keterlambatannya. */
export function BuildingSettings() {
  const { data, isPending, error } = useResource<Values>('/settings');
  return <Card title="Tagihan iuran gedung" subtitle="Dipakai saat menerbitkan tagihan bulanan ke pemilik unit.">
    <QueryState pending={isPending} error={error}>{data && <BuildingForm values={data} />}</QueryState>
  </Card>;
}

function BuildingForm({ values }: { values: Values }) {
  const [type, setType] = useState(values.buildingLateFeeType);
  const save = useWrite((form: FormData) => patch('/settings', {
    buildingDueDay: NumberField(form, 'dueDay'), buildingLateFeeType: type, buildingLateFeeValue: type === 'NONE' ? 0 : NumberField(form, 'feeValue'),
  }));
  return <>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
      <label>Jatuh tempo tiap bulan (tanggal)<input name="dueDay" type="number" min={1} max={28} required defaultValue={values.buildingDueDay} /></label>
      <label>Denda keterlambatan<select value={type} onChange={(event) => setType(event.target.value as Values['buildingLateFeeType'])}>
        <option value="NONE">Tidak ada</option><option value="PERCENT">Persen dari sisa tagihan</option><option value="FIXED">Nominal tetap</option>
      </select></label>
      {type !== 'NONE' && <label>{type === 'PERCENT' ? 'Persentase (%)' : 'Nominal (Rp)'}
        <input key={type} name="feeValue" type="number" required min={1} max={type === 'PERCENT' ? 100 : undefined} defaultValue={values.buildingLateFeeType === type ? values.buildingLateFeeValue : undefined} /></label>}
      <p className="text-sm text-muted md:col-span-2">Denda ditambahkan sekali ke tagihan pada hari setelah jatuh tempo, bila tagihan belum lunas.</p>
    </Form>
    {save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Pengaturan disimpan.</p>}
  </>;
}
