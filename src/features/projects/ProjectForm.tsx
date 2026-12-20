'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { rp } from '@/lib/format';
import { BookSelect, FUNDS, type Options } from '@/features/purchasing/shared';
import { BUDGET_CATEGORIES, PROJECT_TYPES, TREATMENTS, type ProjectDetail } from './labels';

type Row = { key: string; category: string; description: string; amount: string };
const row = (data: Partial<Row> = {}): Row => ({ key: crypto.randomUUID(), category: 'MATERIAL', description: '', amount: '', ...data });

/** Proyek baru, atau ubah proyek yang masih draf. */
export function ProjectForm({ options, project, onDone }: { options: Options; project?: ProjectDetail; onDone: (id: string) => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const vendors = useResource<{ id: string; name: string }[]>('/vendors/options');
  const [propertyId, setPropertyId] = useState(project?.propertyId ?? options.properties[0]?.id ?? '');
  const [unitId, setUnitId] = useState(project?.unitId ?? '');
  const [fundedBy, setFundedBy] = useState(project?.fundedBy ?? 'OPERATING');
  const [book, setBook] = useState(project?.book ?? options.books[0] ?? 'OPERATOR');
  const [treatment, setTreatment] = useState(project?.treatment ?? 'CAPITALIZE');
  const chargeable = !!unitId && treatment === 'EXPENSE' && fundedBy === 'OPERATING' && book === 'OPERATOR';
  const [start, setStart] = useState(project?.plannedStart ?? options.today);
  const [budget, setBudget] = useState(() => project?.budgetLines.map((line) => row({ ...line, amount: String(line.amount) })) ?? [row()]);
  const set = (key: string, change: Partial<Row>) => setBudget(budget.map((item) => (item.key === key ? { ...item, ...change } : item)));
  const save = useWrite(async (form: FormData) => {
    const input = {
      name: Text(form, 'name'), propertyId, unitId: unitId || null, area: unitId ? undefined : Text(form, 'area') || undefined, type: Text(form, 'type'), treatment, fundedBy, chargeToOwner: chargeable && form.has('chargeToOwner'), book: fundedBy === 'SINKING_FUND' ? undefined : book,
      contractorVendorId: Text(form, 'contractorVendorId') || null, plannedStart: start, plannedEnd: Text(form, 'plannedEnd'), blockUnit: !!unitId && form.has('blockUnit'),
      retentionPct: NumberField(form, 'retentionPct') || 0, maintenanceDays: NumberField(form, 'maintenanceDays') || 0, notes: Text(form, 'notes') || undefined,
      budget: budget.map((item) => ({ category: item.category, description: item.description.trim(), amount: Number(item.amount) })),
    };
    return (project ? await api<{ id: string; number: string }>(`/projects/${project.id}`, { method: 'PUT', body: JSON.stringify(input) }) : await post<{ id: string; number: string }>('/projects', { ...input, clientRef: ref })).data;
  }, (data) => { toast(project ? 'Perubahan proyek disimpan' : `${data.number} disimpan sebagai draf`); onDone(data.id); });

  return <QueryState pending={vendors.isPending} error={vendors.error}><Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={project ? 'Simpan perubahan' : 'Simpan draf'}>
    <label className="md:col-span-2">Nama proyek<input name="name" required minLength={3} maxLength={120} defaultValue={project?.name} placeholder="Mis. Renovasi kamar mandi A-1205" /></label>
    <label>Jenis<select name="type" defaultValue={project?.type ?? 'RENOVATION'}>{Object.entries(PROJECT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>Biayanya dicatat<select value={treatment} onChange={(event) => setTreatment(event.target.value)}>{Object.entries(TREATMENTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {options.properties.length > 1 && <label className="md:col-span-2">Properti<select value={propertyId} onChange={(event) => { setPropertyId(event.target.value); setUnitId(''); }}>{options.properties.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    <label>Dikerjakan di<select value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="">Area bersama</option>{options.units.filter((unit) => unit.propertyId === propertyId).map((unit) => <option key={unit.id} value={unit.id}>Unit {unit.number}</option>)}</select></label>
    {!unitId ? <label>Nama area<input name="area" required maxLength={150} defaultValue={project?.area ?? ''} placeholder="Mis. Lobi lantai dasar" /></label>
      : <label className="flex items-center"><input name="blockUnit" type="checkbox" defaultChecked={project?.blockUnit ?? true} />Tutup unit dari penyewaan selama pengerjaan</label>}
    {chargeable && <label className="flex items-center md:col-span-2"><input name="chargeToOwner" type="checkbox" defaultChecked={project?.chargeToOwner} />Ditanggung pemilik unit: biayanya ditagihkan ke pemilik saat proyek selesai</label>}
    <label>Rencana mulai<input type="date" required value={start} onChange={(event) => setStart(event.target.value)} /></label>
    <label>Rencana selesai<input name="plannedEnd" type="date" required min={start} defaultValue={project?.plannedEnd} /></label>
    <label>Dibiayai dari<select value={fundedBy} onChange={(event) => setFundedBy(event.target.value)}>{Object.entries(FUNDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {fundedBy === 'OPERATING' && <BookSelect options={options} value={book} onChange={setBook} />}
    <label>Kontraktor<select name="contractorVendorId" defaultValue={project?.contractorVendorId ?? ''}><option value="">Belum ada / dikerjakan sendiri</option>{vendors.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Retensi (%)<input name="retentionPct" type="number" min={0} max={50} step={0.01} defaultValue={project?.retentionPct || ''} placeholder="0" /></label>
    <label>Masa pemeliharaan (hari)<input name="maintenanceDays" type="number" min={0} max={730} defaultValue={project?.maintenanceDays || ''} placeholder="0" /></label>
    <fieldset className="space-y-3 md:col-span-2"><legend className="mb-2 font-bold">Anggaran</legend>
      {budget.map((item, index) => <div key={item.key} className="grid grid-cols-[1fr_auto] items-end gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)_auto]">
        <label className="col-span-2 md:col-span-1">Kelompok<select value={item.category} onChange={(event) => set(item.key, { category: event.target.value })}>{Object.entries(BUDGET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="col-span-2 md:col-span-1">Rincian<input required minLength={2} maxLength={200} value={item.description} onChange={(event) => set(item.key, { description: event.target.value })} placeholder="Mis. Keramik 12 m²" /></label>
        <label>Nilai (Rp)<input type="number" required min={1} value={item.amount} onChange={(event) => set(item.key, { amount: event.target.value })} /></label>
        <button type="button" className="btn s d" disabled={budget.length === 1} aria-label={`Hapus baris anggaran ${index + 1}`} onClick={() => setBudget(budget.filter((other) => other.key !== item.key))}><Trash2 size={15} aria-hidden /></button>
      </div>)}
      <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" className="btn s" disabled={budget.length >= 50} onClick={() => setBudget([...budget, row()])}><Plus size={15} aria-hidden />Tambah baris</button>
        <b className="tabular-nums">Total {rp(budget.reduce((sum, item) => sum + Number(item.amount || 0), 0))}</b></div>
    </fieldset>
    <label className="md:col-span-2">Catatan<textarea name="notes" rows={2} maxLength={1000} defaultValue={project?.notes ?? ''} /></label>
  </Form></QueryState>;
}
