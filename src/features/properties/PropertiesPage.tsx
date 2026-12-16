'use client';

import { useState } from 'react';
import { Card, Modal, PageHeader } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { post } from '@/lib/api';
import { Attachments } from '@/components/Attachments';

type Floor = { id: string; label: string; unitCount: number };
type Tower = { id: string; name: string; code: string; floors: Floor[] };
type UnitType = { id: string; name: string; capacity: number; areaM2: number };
type Property = { id: string; name: string; code: string; address?: string; towers: Tower[]; unitTypes: UnitType[] };
type Action =
  | { kind: 'property' }
  | { kind: 'tower' | 'type' | 'unit'; property: Property }
  | { kind: 'floor'; tower: Tower }
  | { kind: 'price'; type: UnitType };

const names = { property: 'Properti', tower: 'Tower', floor: 'Lantai', type: 'Tipe unit', unit: 'Unit', price: 'Tarif tipe unit' };

export function PropertiesPage() {
  const { can } = useAuth();
  const list = useResource<Property[]>('/properties');
  const [action, setAction] = useState<Action>();
  const [files, setFiles] = useState<Property>();
  const write = useWrite(async (form: FormData) => {
    if (!action) return;
    switch (action.kind) {
      case 'property': return post('/properties', { name: Text(form, 'name'), code: Text(form, 'code'), address: Text(form, 'address') });
      case 'tower': return post(`/properties/${action.property.id}/towers`, { name: Text(form, 'name'), code: Text(form, 'code') });
      case 'floor': return post(`/towers/${action.tower.id}/floors`, { label: Text(form, 'name'), number: NumberField(form, 'number') });
      case 'type': return post('/unit-types', { propertyId: action.property.id, name: Text(form, 'name'), areaM2: NumberField(form, 'area'), capacity: NumberField(form, 'capacity'), bedrooms: NumberField(form, 'bedrooms'), bathrooms: NumberField(form, 'bathrooms') });
      case 'unit': return post('/units', { number: Text(form, 'number'), floorId: Text(form, 'floorId'), unitTypeId: Text(form, 'unitTypeId') });
      case 'price': return post(`/unit-types/${action.type.id}/pricing`, { daily: NumberField(form, 'daily'), weekly: NumberField(form, 'weekly'), monthly: NumberField(form, 'monthly'), deposit: NumberField(form, 'deposit'), effectiveFrom: Text(form, 'effectiveFrom') });
    }
  }, () => setAction(undefined));

  const open = (value: Action) => { write.reset(); setAction(value); };
  return <><PageHeader title="Properti dan gedung" actions={<button className="btn p" onClick={() => open({ kind: 'property' })}>Tambah properti</button>} />
    <QueryState pending={list.isPending} error={list.error}>
      <div className="space-y-4">{list.data?.map((property) => <Card key={property.id} title={property.name} subtitle={[property.code, property.address].filter(Boolean).join(' · ')}
        actions={<div className="flex flex-wrap gap-2">
          <button className="btn s" onClick={() => setFiles(property)}>Dokumen & foto</button>
          <button className="btn s" onClick={() => open({ kind: 'tower', property })}>Tambah tower</button>
          <button className="btn s" onClick={() => open({ kind: 'type', property })}>Tambah tipe</button>
          <button className="btn s" disabled={!property.unitTypes.length || !property.towers.some((tower) => tower.floors.length)} onClick={() => open({ kind: 'unit', property })}>Tambah unit</button>
        </div>}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">{property.towers.map((tower) => <section className="rounded-panel border border-line p-3" key={tower.id}>
            <div className="flex items-center justify-between gap-2"><h3>{tower.name}</h3><button className="btn s" onClick={() => open({ kind: 'floor', tower })}>Tambah lantai</button></div>
            <ul className="mt-2 space-y-1 text-sm text-muted">{tower.floors.map((floor) => <li key={floor.id}>{floor.label} · {floor.unitCount} unit</li>)}</ul>
          </section>)}</div>
          <div className="space-y-2">{property.unitTypes.map((type) => <div key={type.id} className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-line p-3">
            <span>{type.name} · {type.areaM2} m² · {type.capacity} orang</span>
            {can('settings.manage') && <button className="btn s" onClick={() => open({ kind: 'price', type })}>Tambah tarif</button>}
          </div>)}</div>
        </div>
      </Card>)}</div>
    </QueryState>
    <Modal open={!!action} title={action && names[action.kind]} onClose={() => setAction(undefined)}>
      {action && <Form pending={write.isPending} error={write.error} action="Simpan" onSubmit={(form) => write.mutate(form)}>
        {['property', 'tower', 'floor', 'type'].includes(action.kind) && <label>Nama<input name="name" minLength={2} maxLength={120} required /></label>}
        {(action.kind === 'property' || action.kind === 'tower') && <label>Kode<input name="code" maxLength={20} pattern="[A-Za-z0-9\-]+" required /></label>}
        {action.kind === 'property' && <label>Alamat<textarea name="address" maxLength={300} /></label>}
        {action.kind === 'floor' && <label>Nomor lantai<input name="number" type="number" min={-99} max={999} required /></label>}
        {action.kind === 'type' && <>{([['area', 'Luas m²', 1], ['capacity', 'Kapasitas', 1], ['bedrooms', 'Kamar tidur', 0], ['bathrooms', 'Kamar mandi', 0]] as const).map(([name, label, min]) => <label key={name}>{label}<input name={name} type="number" min={min} step={name === 'area' ? '0.01' : 1} required /></label>)}</>}
        {action.kind === 'unit' && <>
          <label>Nomor unit<input name="number" maxLength={30} required /></label>
          <label>Lantai<select name="floorId" required>{action.property.towers.flatMap((tower) => tower.floors.map((floor) => <option key={floor.id} value={floor.id}>{tower.name} · {floor.label}</option>))}</select></label>
          <label>Tipe unit<select name="unitTypeId" required>{action.property.unitTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
        </>}
        {action.kind === 'price' && <>
          <label>Berlaku mulai<input type="date" name="effectiveFrom" required /></label>
          {([['daily', 'Harian'], ['weekly', 'Mingguan'], ['monthly', 'Bulanan'], ['deposit', 'Deposit']] as const).map(([name, label]) => <label key={name}>{label} (Rp)<input name={name} type="number" min={0} max={1000000000000} required /></label>)}
        </>}
      </Form>}
    </Modal>
    <Modal open={!!files} wide title={files ? `${files.name} · dokumen & foto` : ''} onClose={() => setFiles(undefined)}>
      {files && <Attachments ownerType="PROPERTY" ownerId={files.id} />}
    </Modal>
  </>;
}
