'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { Card, ErrorState, PageHeader, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { rp } from '@/lib/format';

type Period = { name: string; start: string; end: string; percent: number };
type Rules = { weekday: number; weekend: number; holidays: Period[] };

export function PricingPage() {
  const settings = useResource<{ pricing: Rules }>('/settings');
  return <>
    <PageHeader title="Manajemen harga" subtitle="Tarif per malam untuk semua unit perusahaan."
      actions={<Link className="btn" href="/properti">Atur tarif dasar</Link>} />
    <QueryState pending={settings.isPending} error={settings.error}>
      {settings.data && <Editor initial={settings.data.pricing} />}
    </QueryState>
  </>;
}

function Editor({ initial }: { initial: Rules }) {
  const [rules, setRules] = useState(initial);
  const [base, setBase] = useState(500000);
  const toast = useToast();
  const save = useWrite((pricing: Rules) => patch('/settings', { pricing }), () => toast('Tarif baru disimpan'));
  const update = (index: number, change: Partial<Period>) => {
    setRules({ ...rules, holidays: rules.holidays.map((row, i) => i === index ? { ...row, ...change } : row) });
  };
  const invalid = rules.holidays.some((period, i) => period.start > period.end ||
    rules.holidays.slice(0, i).some((other) => period.start <= other.end && other.start <= period.end));
  const regular = [
    { key: 'weekday', name: 'Senin–Jumat' },
    { key: 'weekend', name: 'Sabtu–Minggu' },
  ] as const;
  const percentages = { type: 'number', min: -100, max: 500, step: 1, required: true } as const;
  return <form onSubmit={(event) => {
    event.preventDefault();
    if (!invalid) save.mutate(rules);
  }}>
    <fieldset disabled={save.isPending} className="grid items-start lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
      <div className="space-y-4">
        <Card title="Tarif reguler" subtitle="Masukkan −10 untuk potongan 10%, 20 untuk kenaikan 20%, atau 0 untuk tarif dasar.">
          <div className="grid sm:grid-cols-2">{regular.map(({ key, name }) =>
            <label key={key}>{name} (%)<input {...percentages} value={Number.isNaN(rules[key]) ? '' : rules[key]}
              onChange={(event) => setRules({ ...rules, [key]: event.target.valueAsNumber })} /></label>)}</div>
        </Card>
        <Card title="Liburan dan tanggal khusus" subtitle="Tarif khusus menggantikan tarif reguler hingga malam terakhir yang dipilih.">
          {rules.holidays.map((row, index) => <div key={index} className="mb-4 grid rounded-xl border border-line p-3 sm:grid-cols-2">
            <label>Nama periode<input required maxLength={80} pattern=".*\S.*" placeholder="Contoh Lebaran" value={row.name} onChange={e => update(index, { name: e.target.value })} /></label>
            <label>Penyesuaian (%)<input {...percentages} value={Number.isNaN(row.percent) ? '' : row.percent} onChange={e => update(index, { percent: e.target.valueAsNumber })} /></label>
            <label>Malam pertama<input required type="date" value={row.start} onChange={e => update(index, { start: e.target.value })} /></label>
            <label>Malam terakhir<input required type="date" min={row.start} value={row.end} onChange={e => update(index, { end: e.target.value })} /></label>
            <button type="button" className="btn s d justify-self-start" onClick={() => setRules({ ...rules, holidays: rules.holidays.filter((_, i) => i !== index) })}><Trash2 size={14} /> Hapus periode</button>
          </div>)}
          <button type="button" className="btn s" disabled={rules.holidays.length >= 100}
            onClick={() => setRules({ ...rules, holidays: [...rules.holidays, { name: '', start: '', end: '', percent: 0 }] })}><Plus size={15} /> Tambah periode</button>
          {invalid && <p role="alert" className="mt-3">Periksa urutan tanggal dan pastikan periode tidak tumpang tindih.</p>}
        </Card>
        {save.error && <ErrorState error={save.error} />}
        <button className="btn p" disabled={invalid}>{save.isPending ? 'Menyimpan…' : 'Simpan aturan harga'}</button>
      </div>
      <Card title="Simulasi per malam" subtitle="Contoh untuk sewa harian dan periode khusus. Paket mingguan dan bulanan memakai tarif paket.">
        <label>Contoh tarif dasar (Rp)<input type="number" min={0} max={1000000000000} value={base} onChange={e => setBase(Number(e.target.value))} /></label>
        {[...regular.map(({ key, name }) => ({ name, percent: rules[key] })), ...rules.holidays].map(({ name, percent }, index) =>
          <div key={index} className="flex flex-wrap justify-between gap-2 border-b border-line py-3"><span>{name || 'Periode khusus'}</span>
            <b className="text-primary">{Number.isFinite(percent) ? rp(base * (100 + percent) / 100) : '—'}</b></div>)}
      </Card>
    </fieldset>
  </form>;
}
