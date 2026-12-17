'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, Chip, Empty, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { del } from '@/lib/api';
import { fd, rp } from '@/lib/format';
import type { Property } from '@/features/properties/types';
import { PriceDialog, type PriceEdit } from './PriceDialog';
import { SOURCE, type Priced, type PriceTarget, type PriceTree, type RentalType } from './types';

type Row = Priced & { key: string; name: string; hint?: string; title: string; target: PriceTarget; base?: boolean };

/** Harga sewa bertingkat: harga dasar tipe unit, lalu boleh dibedakan per tower, lantai, dan unit. */
export function PricesPage() {
  const toast = useToast();
  const properties = useResource<Property[]>('/properties');
  const types = useResource<RentalType[]>('/rental-types');
  const [picked, setPicked] = useState('');
  const propertyId = picked || properties.data?.[0]?.id || '';
  const prices = useResource<PriceTree>(`/prices?propertyId=${propertyId}`, !!propertyId);
  const [towerId, setTowerId] = useState('');
  const [edit, setEdit] = useState<PriceEdit>();
  const [removing, setRemoving] = useState<Row>();
  const remove = useWrite((row: Row) => del(`/prices?${new URLSearchParams(row.target as Record<string, string>)}`), () => { toast('Harga khusus dihapus'); setRemoving(undefined); });

  const tree = prices.data;
  const tower = tree?.towers.find((row) => row.id === towerId);
  const active = types.data?.filter((type) => type.isActive) ?? [];
  const typeName = (id: string) => tree?.unitTypes.find((type) => type.id === id)?.name ?? '';
  const table = (rows: Row[]) => <PriceTable rows={rows} types={active} onEdit={setEdit} onRemove={(row) => { remove.reset(); setRemoving(row); }} />;

  return <>
    <PageHeader title="Harga sewa" actions={<Link className="btn" href="/jenis-sewa">Atur jenis sewa</Link>} />
    <QueryState pending={properties.isPending || types.isPending} error={properties.error ?? types.error}>
      {!propertyId ? <Card><Empty>Belum ada gedung. Tambahkan dulu di menu Gedung & unit.</Empty></Card> : <>
        {properties.data!.length > 1 && <label className="mb-4 block max-w-sm">Properti<select value={propertyId} onChange={(event) => { setPicked(event.target.value); setTowerId(''); }}>
          {properties.data!.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select></label>}
        <QueryState pending={prices.isPending} error={prices.error}>{tree && <>
          <div className="tabs" role="group" aria-label="Pilih tower">
            {[{ id: '', name: 'Harga dasar' }, ...tree.towers].map((row) => <button key={row.id} type="button" className={(tower?.id ?? '') === row.id ? 'on' : ''} aria-pressed={(tower?.id ?? '') === row.id} onClick={() => setTowerId(row.id)}>{row.name}</button>)}
          </div>
          {!tower ? <Card title="Harga dasar per tipe unit" subtitle="Berlaku di semua tower, kecuali yang diberi harga khusus. Buka tab tower untuk membedakan harganya per tower, lantai, atau unit.">
            {table(tree.unitTypes.map((type) => ({ ...type, key: type.id, name: type.name, hint: `${type.areaM2.toLocaleString('id-ID')} m² · ${type.capacity} orang`, title: `Harga dasar ${type.name}`, target: { unitTypeId: type.id }, base: true })))}
          </Card> : <div className="space-y-4">
            <Card title={`Harga ${tower.name}`} subtitle="Berlaku untuk semua lantai di tower ini, kecuali lantai atau unit yang diberi harga khusus.">
              {table(tower.prices.map((row) => ({ ...row, key: row.unitTypeId, name: typeName(row.unitTypeId), title: `Harga ${typeName(row.unitTypeId)} di ${tower.name}`, target: { unitTypeId: row.unitTypeId, towerId: tower.id } })))}
            </Card>
            {tower.floors.filter((floor) => floor.units.length).map((floor) => <Card key={floor.id} title={floor.label} subtitle={`${floor.units.length} unit`}>
              {table([
                ...floor.prices.map((row) => ({ ...row, key: row.unitTypeId, name: `Semua ${typeName(row.unitTypeId)}`, hint: 'di lantai ini', title: `Harga ${typeName(row.unitTypeId)} di ${tower.name}, ${floor.label}`, target: { unitTypeId: row.unitTypeId, floorId: floor.id } })),
                ...floor.units.map((unit) => ({ ...unit, key: unit.id, name: `Unit ${unit.number}`, hint: `${typeName(unit.unitTypeId)} · ${unit.areaM2.toLocaleString('id-ID')} m²`, title: `Harga unit ${unit.number}`, target: { unitId: unit.id } })),
              ])}
            </Card>)}
          </div>}
        </>}</QueryState>
      </>}
    </QueryState>
    {edit && <PriceDialog edit={edit} onClose={() => setEdit(undefined)} />}
    <Modal open={!!removing} title="Hapus harga khusus?" onClose={() => setRemoving(undefined)} footer={removing && <>
      <button className="btn" onClick={() => setRemoving(undefined)}>Batal</button>
      <button className="btn d" disabled={remove.isPending} aria-busy={remove.isPending} onClick={() => remove.mutate(removing)}>{remove.isPending ? 'Menghapus…' : 'Hapus harga khusus'}</button>
    </>}>
      {remove.error ? <ErrorState error={remove.error} /> : <p>{removing?.title} dihapus, termasuk yang terjadwal, lalu kembali mengikuti harga di atasnya. Booking yang sudah dibuat tidak berubah.</p>}
    </Modal>
  </>;
}

function PriceTable({ rows, types, onEdit, onRemove }: { rows: Row[]; types: RentalType[]; onEdit: (edit: PriceEdit) => void; onRemove: (row: Row) => void }) {
  if (!rows.length) return <Empty>Belum ada unit di sini.</Empty>;
  return <div className="scroll"><table className="stack"><thead><tr>
    <th>Untuk</th>{types.map((type) => <th key={type.id} className="n">{type.name}</th>)}<th>Asal harga</th><th>Aksi</th>
  </tr></thead><tbody>{rows.map((row) => <tr key={row.key}>
    <td data-l="Untuk"><b>{row.name}</b>{row.hint && <small className="block">{row.hint}</small>}</td>
    {types.map((type) => {
      const item = row.sheet?.items.find((price) => price.rentalTypeId === type.id);
      return <td key={type.id} data-l={type.name} className="n">{item ? <>{rp(item.price)}<small className="block">Deposit {rp(item.deposit)}</small></> : '—'}</td>;
    })}
    <td data-l="Asal harga">
      {!row.sheet ? <Chip color="--red">Belum diisi</Chip> : row.base ? <Chip color="--gry">Harga dasar</Chip>
        : 'unitId' in row.target || !row.own ? <Chip color={row.sheet.source === 'UNIT' ? '--blu' : '--gry'}>{SOURCE[row.sheet.source]}</Chip> : <Chip color="--blu">Harga khusus</Chip>}
      {row.upcoming.map((sheet) => <small className="mt-1 block" key={sheet.effectiveFrom}>Mulai {fd(sheet.effectiveFrom, true)}: {sheet.items.filter((item) => item.isActive).map((item) => `${item.name} ${rp(item.price)}`).join(', ')}</small>)}
    </td>
    <td data-l="Aksi"><div className="flex flex-wrap gap-2">
      <button className={`btn s${row.sheet ? '' : ' p'}`} onClick={() => onEdit({ target: row.target, title: row.title, current: (row.upcoming.at(-1) ?? row.sheet)?.items })}>{row.sheet ? row.own ? 'Ubah harga' : 'Bedakan harga' : 'Isi harga'}</button>
      {row.own && !row.base && <button className="btn s d" onClick={() => onRemove(row)}>Hapus</button>}
    </div></td>
  </tr>)}</tbody></table></div>;
}
