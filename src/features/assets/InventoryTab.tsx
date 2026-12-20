'use client';

import { useState } from 'react';
import { Card, useToast } from '@/components/ui';
import { Form, QueryState, useResource, useWrite } from '@/components/Workspace';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { InventoryEditor, toDraft, type InventoryItem } from '@/features/units/InventoryEditor';

type UnitType = { id: string; name: string; propertyId: string; propertyName: string };

/** Isi standar per tipe unit: daftar barang yang seharusnya ada, dengan harga gantinya. */
export function InventoryTab({ unitTypes }: { unitTypes: UnitType[] }) {
  const { can } = useAuth();
  const [picked, setPicked] = useState(unitTypes[0]?.id ?? '');
  const many = new Set(unitTypes.map((row) => row.propertyId)).size > 1;
  const data = useResource<InventoryItem[]>(`/inventory-templates/${picked}`, !!picked);
  return <Card title="Isi standar per tipe unit" subtitle="Daftar barang yang seharusnya ada di unit. Muncul otomatis saat pemeriksaan check-in dan check-out, lengkap dengan harga gantinya bila rusak atau hilang.">
    {!unitTypes.length ? <p className="text-sm text-muted">Belum ada tipe unit.</p> : <div className="space-y-4">
      <div className="list-filters"><label>Tipe unit<select value={picked} onChange={(event) => setPicked(event.target.value)}>{unitTypes.map((row) => <option key={row.id} value={row.id}>{row.name}{many && ` · ${row.propertyName}`}</option>)}</select></label></div>
      <QueryState pending={data.isPending} error={data.error}>{data.data && <Template key={picked} id={picked} initial={data.data} editable={can('unit.manage')} />}</QueryState>
    </div>}
  </Card>;
}

function Template({ id, initial, editable }: { id: string; initial: InventoryItem[]; editable: boolean }) {
  const toast = useToast();
  const [items, setItems] = useState(() => initial.map(toDraft));
  const save = useWrite(async (apply: boolean) => (await api<{ units: number }>(`/inventory-templates/${id}`, { method: 'PUT', body: JSON.stringify({ apply, items: items.map(({ name, qty, replacementPrice }) => ({ name: name.trim(), qty, replacementPrice })) }) })).data,
    ({ units }) => toast(units ? `Isi standar disimpan dan diterapkan ke ${units} unit` : 'Isi standar disimpan'));
  return <Form onSubmit={(form) => save.mutate(form.has('apply'))} pending={save.isPending} error={save.error} action="Simpan" disabled={!editable}>
    <InventoryEditor items={items} onChange={setItems} />
    <label className="flex items-center md:col-span-2"><input type="checkbox" name="apply" defaultChecked />Terapkan ke semua unit tipe ini: barang yang belum ada ditambahkan dan harga gantinya disamakan. Barang khusus unit tidak dihapus.</label>
  </Form>;
}
