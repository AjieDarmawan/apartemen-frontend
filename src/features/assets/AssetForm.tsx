'use client';

import { useState } from 'react';
import { Form, NumberField, Text, useResource, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';
import type { Unit } from '@/features/bookings/types';
import { usePropertyPicker } from '@/features/building/usePropertyPicker';
import { ASSET_CATEGORIES, CONDITIONS } from './labels';
import type { Asset } from './types';

/** Pilihan lokasi: unit atau area bersama. Dipakai di form aset baru dan pindah lokasi. */
export function PlaceFields({ units }: { units: Unit[] }) {
  const [inUnit, setInUnit] = useState(false);
  return <>
    <label>Tempat<select value={inUnit ? 'UNIT' : 'AREA'} onChange={(event) => setInUnit(event.target.value === 'UNIT')}><option value="AREA">Area / ruang bersama</option><option value="UNIT">Di dalam unit</option></select></label>
    {inUnit ? <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
      : <label>Lokasi<input name="location" required minLength={2} maxLength={150} placeholder="Lobi lantai dasar, ruang genset" /></label>}
  </>;
}
export const placeOf = (form: FormData) => ({ unitId: Text(form, 'unitId') || null, location: Text(form, 'location') || undefined });

/** Tambah atau ubah aset. Lokasi dan kondisi aset yang sudah ada diubah lewat aksinya sendiri supaya masuk riwayat. */
export function AssetForm({ asset, onDone }: { asset?: Asset; onDone: (asset: Asset) => void }) {
  const picker = usePropertyPicker();
  const units = useResource<Unit[]>(`/units?propertyId=${picker.propertyId}`, !asset && !!picker.propertyId);
  const save = useWrite(async (form: FormData) => {
    const input = {
      name: Text(form, 'name'), category: Text(form, 'category'), brand: Text(form, 'brand'), model: Text(form, 'model'), serialNo: Text(form, 'serialNo'), vendor: Text(form, 'vendor'),
      custodian: Text(form, 'custodian'), notes: Text(form, 'notes'), purchaseDate: Text(form, 'purchaseDate') || null, purchasePrice: NumberField(form, 'purchasePrice') || 0,
      usefulLifeMonths: NumberField(form, 'usefulLifeYears') ? Math.round(NumberField(form, 'usefulLifeYears') * 12) : null, salvageValue: NumberField(form, 'salvageValue') || 0, warrantyUntil: Text(form, 'warrantyUntil') || null,
    };
    return (asset ? await patch<Asset>(`/assets/${asset.id}`, input) : await post<Asset>('/assets', { ...input, ...placeOf(form), condition: Text(form, 'condition'), propertyId: picker.propertyId })).data;
  }, onDone);
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={asset ? 'Simpan perubahan' : 'Tambah aset'} disabled={!asset && !picker.propertyId}>
    {!asset && (picker.properties.data?.length ?? 0) > 1 && <div className="md:col-span-2">{picker.select}</div>}
    <label className="md:col-span-2">Nama aset<input name="name" required minLength={2} maxLength={120} defaultValue={asset?.name} placeholder="Genset 250 kVA" /></label>
    <label>Kategori<select name="category" defaultValue={asset?.category ?? 'OTHER'}>{Object.entries(ASSET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {!asset && <label>Kondisi<select name="condition" defaultValue="GOOD">{Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
    {!asset && <PlaceFields units={units.data ?? []} />}
    <label>Merek<input name="brand" maxLength={80} defaultValue={asset?.brand ?? ''} /></label>
    <label>Model / tipe<input name="model" maxLength={80} defaultValue={asset?.model ?? ''} /></label>
    <label>Nomor seri<input name="serialNo" maxLength={80} defaultValue={asset?.serialNo ?? ''} /></label>
    <label>Penanggung jawab<input name="custodian" maxLength={120} defaultValue={asset?.custodian ?? ''} placeholder="Teknisi shift pagi" /></label>
    <label>Tanggal beli<input name="purchaseDate" type="date" defaultValue={asset?.purchaseDate ?? ''} /></label>
    <label>Harga beli (Rp)<input name="purchasePrice" type="number" min={0} defaultValue={asset?.purchasePrice || ''} /></label>
    <label>Masa manfaat (tahun)<input name="usefulLifeYears" type="number" min={0.5} max={50} step={0.5} defaultValue={asset?.usefulLifeMonths ? asset.usefulLifeMonths / 12 : ''} placeholder="Kosong = tidak disusutkan" /></label>
    <label>Nilai sisa (Rp)<input name="salvageValue" type="number" min={0} defaultValue={asset?.salvageValue || ''} placeholder="0" /></label>
    <label>Vendor / toko<input name="vendor" maxLength={120} defaultValue={asset?.vendor ?? ''} /></label>
    <label>Garansi sampai<input name="warrantyUntil" type="date" defaultValue={asset?.warrantyUntil ?? ''} /></label>
    <label className="md:col-span-2">Catatan<input name="notes" maxLength={500} defaultValue={asset?.notes ?? ''} /></label>
  </Form>;
}
