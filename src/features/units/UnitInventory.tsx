'use client';

import { useState } from 'react';
import { Chip, useToast } from '@/components/ui';
import { Form, QueryState, useResource, useWrite } from '@/components/Workspace';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { InventoryEditor, toDraft, type Draft, type InventoryItem } from './InventoryEditor';

type Item = InventoryItem & { id: string; condition: string; asset: { code: string; name: string } | null };
type Data = { propertyId: string; items: Item[]; template: InventoryItem[] };
const CONDITION: Record<string, [string, string]> = { DAMAGED: ['Rusak', '--amb'], MISSING: ['Hilang', '--red'] };

/** Barang yang ada di unit. Dipakai sebagai isian awal pemeriksaan saat check-in dan check-out. */
export function UnitInventory({ id }: { id: string }) {
  const { can } = useAuth();
  const toast = useToast();
  const data = useResource<Data>(`/units/${id}/inventory`);
  const [draft, setDraft] = useState<Draft[]>();
  const save = useWrite(() => api(`/units/${id}/inventory`, { method: 'PUT', body: JSON.stringify({ items: draft!.map(({ name, qty, replacementPrice, condition, assetId }) => ({ name: name.trim(), qty, replacementPrice, condition, assetId: assetId ?? null })) }) }),
    () => { toast('Isi unit disimpan'); setDraft(undefined); });
  const edit = (items: InventoryItem[]) => { save.reset(); setDraft(items.map((item) => toDraft({ ...item, condition: item.condition ?? 'GOOD' }))); };
  return <section className="space-y-3 rounded-panel border border-line p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3>Isi unit</h3>
      {can('unit.manage') && data.data && !draft && <div className="flex flex-wrap gap-2">
        {!data.data.items.length && data.data.template.length > 0 && <button className="btn s" onClick={() => edit(data.data!.template)}>Pakai isi standar tipe ini</button>}
        <button className="btn s" onClick={() => edit(data.data!.items)}>{data.data.items.length ? 'Ubah isi' : 'Isi manual'}</button>
      </div>}</div>
    <QueryState pending={data.isPending} error={data.error}>{draft ? <div className="space-y-3">
      <Form onSubmit={() => save.mutate(undefined)} pending={save.isPending} error={save.error} action="Simpan isi unit"><InventoryEditor items={draft} onChange={setDraft} conditions /></Form>
      <button className="btn s" disabled={save.isPending} onClick={() => setDraft(undefined)}>Batal</button>
    </div> : data.data?.items.length ? <ul className="grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">{data.data.items.map((item) => <li key={item.id} className="flex flex-wrap items-center gap-2 border-b border-line py-1">
      <span>{item.qty > 1 && `${item.qty} × `}{item.name}</span>{CONDITION[item.condition] && <Chip color={CONDITION[item.condition]![1]}>{CONDITION[item.condition]![0]}</Chip>}
      <span className="ml-auto text-muted">{[item.asset?.code, item.replacementPrice > 0 && rp(item.replacementPrice)].filter(Boolean).join(' · ')}</span>
    </li>)}</ul> : <p className="text-sm text-muted">Belum didata. Kalau diisi, daftar ini langsung muncul saat pemeriksaan check-in dan check-out.</p>}</QueryState>
  </section>;
}
