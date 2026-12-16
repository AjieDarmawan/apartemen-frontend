'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Card, Chip, Empty, Modal, PageHeader } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { Attachments } from '@/components/Attachments';
import { UnitFormDialog } from '@/features/units/UnitFormDialog';
import { PriceDialog, type PriceTarget } from './PriceDialog';
import type { Property, Tower, UnitType } from './types';

type Action =
  | { kind: 'property'; property?: Property }
  | { kind: 'tower'; property: Property }
  | { kind: 'floor'; tower: Tower }
  | { kind: 'type'; property: Property; type?: UnitType };

const names = { property: 'properti', tower: 'tower', floor: 'lantai', type: 'tipe unit' };
const titleOf = (action: Action) => `${(action.kind === 'property' && action.property) || (action.kind === 'type' && action.type) ? 'Ubah' : 'Tambah'} ${names[action.kind]}`;

export function PropertiesPage() {
  const { can } = useAuth();
  const list = useResource<Property[]>('/properties');
  const [action, setAction] = useState<Action>();
  const [files, setFiles] = useState<Property>();
  const [price, setPrice] = useState<PriceTarget>();
  const [unitFor, setUnitFor] = useState<string>();
  const write = useWrite(async (form: FormData) => {
    if (!action) return;
    const name = Text(form, 'name');
    switch (action.kind) {
      case 'property': {
        const address = Text(form, 'address');
        return action.property ? patch(`/properties/${action.property.id}`, { name, address }) : post('/properties', { name, code: Text(form, 'code'), address });
      }
      case 'tower': return post(`/properties/${action.property.id}/towers`, { name, code: Text(form, 'code') });
      case 'floor': return post(`/towers/${action.tower.id}/floors`, { label: name, number: NumberField(form, 'number') });
      case 'type': {
        const input = { name, areaM2: NumberField(form, 'area'), capacity: NumberField(form, 'capacity'), bedrooms: NumberField(form, 'bedrooms'), bathrooms: NumberField(form, 'bathrooms') };
        return action.type ? patch(`/unit-types/${action.type.id}`, input) : post('/unit-types', { propertyId: action.property.id, ...input });
      }
    }
  }, () => setAction(undefined));
  const open = (value: Action) => { write.reset(); setAction(value); };
  const manageUnits = can('unit.manage');
  const manageProperty = can('property.manage');

  return <><PageHeader title="Properti, unit & harga" subtitle="Atur harga sewa, tipe unit, unit, tower, dan lantai."
    actions={manageProperty && <button className="btn p" onClick={() => open({ kind: 'property' })}>Tambah properti</button>} />
    <QueryState pending={list.isPending} error={list.error}>
      {!list.data?.length && <Card><Empty>Belum ada properti. Mulai dari Tambah properti, lalu isi tower, lantai, tipe unit, harga, dan unitnya.</Empty></Card>}
      <div className="space-y-4">{list.data?.map((property) => {
        const ready = property.unitTypes.length > 0 && property.towers.some((tower) => tower.floors.length);
        return <Card key={property.id} title={property.name} subtitle={[property.code, property.address].filter(Boolean).join(' · ')}
          actions={<div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => setFiles(property)}>Dokumen & foto</button>
            {manageProperty && <button className="btn s" onClick={() => open({ kind: 'property', property })}>Ubah properti</button>}
          </div>}>
          <div className="space-y-6">
            <Section title="Harga per tipe unit" hint="Harga berlaku untuk semua unit bertipe sama. Harga khusus satu unit diatur dari detail unitnya."
              action={manageUnits && <button className="btn s" onClick={() => open({ kind: 'type', property })}>Tambah tipe unit</button>}>
              {!property.unitTypes.length ? <Empty>Belum ada tipe unit, misalnya Studio atau 1BR.</Empty> : <div className="scroll"><table className="stack"><thead><tr>
                <th>Tipe</th><th className="n">Per malam</th><th className="n">Per minggu</th><th className="n">Per bulan</th><th className="n">Deposit</th><th>Aksi</th>
              </tr></thead><tbody>{property.unitTypes.map((type) => <tr key={type.id}>
                <td data-l="Tipe"><b>{type.name}</b><small className="block">{type.areaM2.toLocaleString('id-ID')} m² · {type.capacity} orang · {type.unitCount} unit</small></td>
                {type.pricing ? (['daily', 'weekly', 'monthly', 'deposit'] as const).map((key, index) => <td key={key} data-l={['Per malam', 'Per minggu', 'Per bulan', 'Deposit'][index]} className="n">{rp(type.pricing![key])}</td>)
                  : <td data-l="Harga" colSpan={4}><Chip color="--red">Harga belum berlaku</Chip> Unit tipe ini belum bisa dibooking.</td>}
                <td data-l="Aksi">
                  {manageUnits && <div className="flex flex-wrap gap-2">
                    <button className="btn s p" onClick={() => setPrice({ path: `/unit-types/${type.id}/pricing`, title: `Harga ${type.name}`, current: type.upcoming.at(-1) ?? type.pricing, note: `Berlaku untuk ${type.unitCount} unit bertipe ${type.name}, kecuali yang punya harga khusus.` })}>{type.pricing ? 'Ubah harga' : 'Isi harga'}</button>
                    <button className="btn s" onClick={() => open({ kind: 'type', property, type })}>Ubah tipe</button>
                  </div>}
                  {type.upcoming.map((row) => <small className="mt-1 block" key={row.effectiveFrom}>Mulai {fd(row.effectiveFrom, true)}: {rp(row.daily)}/malam, {rp(row.weekly)}/minggu, {rp(row.monthly)}/bulan</small>)}
                </td>
              </tr>)}</tbody></table></div>}
            </Section>
            <Section title="Tower, lantai, dan unit" hint={ready ? undefined : 'Tombol Tambah unit aktif setelah ada minimal satu lantai dan satu tipe unit.'}
              action={<div className="flex flex-wrap gap-2">
                <Link className="btn s" href="/unit?view=list">Lihat semua unit</Link>
                {manageProperty && <button className="btn s" onClick={() => open({ kind: 'tower', property })}>Tambah tower</button>}
                {manageUnits && <button className="btn s p" disabled={!ready} onClick={() => setUnitFor(property.id)}>Tambah unit</button>}
              </div>}>
              {!property.towers.length ? <Empty>Belum ada tower.</Empty> : <div className="grid gap-3 md:grid-cols-2">{property.towers.map((tower) => <section className="rounded-panel border border-line p-3" key={tower.id}>
                <div className="flex items-center justify-between gap-2"><h4 className="m-0 font-bold">{tower.name}</h4>{manageProperty && <button className="btn s" onClick={() => open({ kind: 'floor', tower })}>Tambah lantai</button>}</div>
                <ul className="mt-2 space-y-1 text-sm text-muted">{tower.floors.map((floor) => <li key={floor.id}>{floor.label} · {floor.unitCount} unit</li>)}</ul>
                {!tower.floors.length && <p className="mt-2 text-sm text-muted">Belum ada lantai.</p>}
              </section>)}</div>}
            </Section>
          </div>
        </Card>;
      })}</div>
    </QueryState>
    <Modal open={!!action} title={action && titleOf(action)} onClose={() => setAction(undefined)}>
      {action && <Form pending={write.isPending} error={write.error} action="Simpan" onSubmit={(form) => write.mutate(form)}>
        <label>Nama<input name="name" minLength={2} maxLength={120} required defaultValue={action.kind === 'property' ? action.property?.name : action.kind === 'type' ? action.type?.name : ''} /></label>
        {((action.kind === 'property' && !action.property) || action.kind === 'tower') && <label>Kode<input name="code" maxLength={20} pattern="[A-Za-z0-9\-]+" required /></label>}
        {action.kind === 'property' && <label>Alamat<textarea name="address" maxLength={300} defaultValue={action.property?.address ?? ''} /></label>}
        {action.kind === 'floor' && <label>Nomor lantai<input name="number" type="number" min={-99} max={999} required /></label>}
        {action.kind === 'type' && ([['area', 'Luas m²', 1, action.type?.areaM2], ['capacity', 'Kapasitas (orang)', 1, action.type?.capacity], ['bedrooms', 'Kamar tidur', 0, action.type?.bedrooms], ['bathrooms', 'Kamar mandi', 0, action.type?.bathrooms]] as const)
          .map(([name, label, min, value]) => <label key={name}>{label}<input name={name} type="number" min={min} step={name === 'area' ? '0.01' : 1} required defaultValue={value} /></label>)}
      </Form>}
    </Modal>
    {price && <PriceDialog target={price} onClose={() => setPrice(undefined)} />}
    {unitFor && <UnitFormDialog propertyId={unitFor} onClose={() => setUnitFor(undefined)} />}
    <Modal open={!!files} wide title={files ? `${files.name} · dokumen & foto` : ''} onClose={() => setFiles(undefined)}>
      {files && <Attachments ownerType="PROPERTY" ownerId={files.id} />}
    </Modal>
  </>;
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0">{title}</h3>{hint && <p className="m-0 text-sm text-muted">{hint}</p>}</div>{action}</div>
    {children}
  </section>;
}
