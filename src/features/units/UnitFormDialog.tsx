import { useState } from 'react';
import { Empty, Modal, useToast } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import type { Property } from '@/features/properties/types';
import { patch, post } from '@/lib/api';
import type { UnitDetail } from './types';

/** Tambah unit, atau ubah `unit`. Properti bisa dipilih bila lebih dari satu; unit lama tidak berpindah properti. */
export function UnitFormDialog({ unit, propertyId, onClose }: { unit?: UnitDetail; propertyId?: string; onClose: () => void }) {
  const toast = useToast();
  const properties = useResource<Property[]>('/properties');
  const [picked, setPicked] = useState(unit?.propertyId ?? propertyId ?? '');
  const property = properties.data?.find((row) => row.id === picked) ?? properties.data?.[0];
  const floors = property?.towers.flatMap((tower) => tower.floors.map((floor) => ({ id: floor.id, label: `${tower.name} · ${floor.label}` }))) ?? [];
  const write = useWrite((form: FormData) => {
    const input = { number: Text(form, 'number'), floorId: Text(form, 'floorId'), unitTypeId: Text(form, 'unitTypeId'), areaM2: Text(form, 'areaM2') ? Number(Text(form, 'areaM2')) : null, block: Text(form, 'block') || (unit ? null : undefined) };
    const notes = Text(form, 'notes');
    return unit ? patch(`/units/${unit.id}`, { ...input, notes: notes || null }) : post('/units', { ...input, notes: notes || undefined });
  }, () => { toast(unit ? 'Unit diperbarui' : 'Unit ditambahkan'); onClose(); });
  return <Modal open title={unit ? `Ubah unit ${unit.number}` : 'Tambah unit'} onClose={onClose}>
    <QueryState pending={properties.isPending} error={properties.error}>
      {!unit && (properties.data?.length ?? 0) > 1 && <label className="mb-4 block">Properti<select value={property?.id} onChange={(event) => setPicked(event.target.value)}>
        {properties.data!.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>}
      {!floors.length || !property?.unitTypes.length ? <Empty>Tambahkan dulu minimal satu lantai dan satu tipe unit di menu Master data › Gedung & unit.</Empty>
        : <Form key={property.id} onSubmit={(form) => write.mutate(form)} pending={write.isPending} error={write.error} action={unit ? 'Simpan perubahan' : 'Tambah unit'}>
          <label>Nomor unit<input name="number" maxLength={30} required placeholder="Mis. A-101" defaultValue={unit?.number} /></label>
          <label>Lantai<select name="floorId" required defaultValue={unit?.floorId}>{floors.map((floor) => <option key={floor.id} value={floor.id}>{floor.label}</option>)}</select></label>
          <label>Tipe unit<select name="unitTypeId" required defaultValue={unit?.unitType.id}>{property.unitTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
          <label>Luas m² (kosong = ikut luas tipe)<input name="areaM2" type="number" min={1} max={99999} step="0.01" defaultValue={unit?.ownArea ?? ''} /></label>
          <label>Blok / sayap (opsional)<input name="block" maxLength={40} placeholder="Mis. Blok B, Sayap Timur" defaultValue={unit?.block ?? ''} /></label>
          <label>Catatan (opsional)<input name="notes" maxLength={500} defaultValue={unit?.notes ?? ''} /></label>
        </Form>}
    </QueryState>
  </Modal>;
}
