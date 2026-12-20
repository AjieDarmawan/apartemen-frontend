'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { BookSelect, FUNDS, useOptions } from '@/features/purchasing/shared';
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
  const { can } = useAuth();
  // Pilihan buku dan sumber dana hanya untuk pengguna yang boleh melihat pilihan pembelian.
  const options = useOptions(!asset && ['purchase.request', 'purchase.order', 'purchase.receive', 'bill.manage', 'sparepart.manage', 'expense.manage', 'project.manage'].some((key) => can(key)));
  const [picked, setBook] = useState('');
  const book = picked || options.data?.books[0] || '';
  const [fundedBy, setFundedBy] = useState('OPERATING');
  // Aset dari dokumen pembelian: nilai, kategori, dan tanggal belinya mengikuti dokumen itu.
  const locked = !!asset && asset.source !== 'MANUAL';
  const units = useResource<Unit[]>(`/units?propertyId=${picker.propertyId}`, !asset && !!picker.propertyId);
  const save = useWrite(async (form: FormData) => {
    const input = {
      name: Text(form, 'name'), category: locked ? asset.category : Text(form, 'category'), brand: Text(form, 'brand'), model: Text(form, 'model'), serialNo: Text(form, 'serialNo'), vendor: Text(form, 'vendor'),
      custodian: Text(form, 'custodian'), notes: Text(form, 'notes'), purchaseDate: locked ? asset.purchaseDate : Text(form, 'purchaseDate') || null, purchasePrice: locked ? asset.purchasePrice : NumberField(form, 'purchasePrice') || 0,
      usefulLifeMonths: NumberField(form, 'usefulLifeYears') ? Math.round(NumberField(form, 'usefulLifeYears') * 12) : null, salvageValue: NumberField(form, 'salvageValue') || 0, warrantyUntil: Text(form, 'warrantyUntil') || null,
    };
    return (asset ? await patch<Asset>(`/assets/${asset.id}`, input) : await post<Asset>('/assets', { ...input, ...placeOf(form), condition: Text(form, 'condition'), fundedBy, ...(fundedBy === 'OPERATING' && book ? { book } : {}), propertyId: picker.propertyId })).data;
  }, onDone);
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={asset ? 'Simpan perubahan' : 'Tambah aset'} disabled={!asset && !picker.propertyId}>
    {!asset && (picker.properties.data?.length ?? 0) > 1 && <div className="md:col-span-2">{picker.select}</div>}
    <label className="md:col-span-2">Nama aset<input name="name" required minLength={2} maxLength={120} defaultValue={asset?.name} placeholder="Genset 250 kVA" /></label>
    <label>Kategori<select name="category" disabled={locked} defaultValue={asset?.category ?? 'OTHER'}>{Object.entries(ASSET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {!asset && <label>Kondisi<select name="condition" defaultValue="GOOD">{Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
    {!asset && <PlaceFields units={units.data ?? []} />}
    <label>Merek<input name="brand" maxLength={80} defaultValue={asset?.brand ?? ''} /></label>
    <label>Model / tipe<input name="model" maxLength={80} defaultValue={asset?.model ?? ''} /></label>
    <label>Nomor seri<input name="serialNo" maxLength={80} defaultValue={asset?.serialNo ?? ''} /></label>
    <label>Penanggung jawab<input name="custodian" maxLength={120} defaultValue={asset?.custodian ?? ''} placeholder="Teknisi shift pagi" /></label>
    <label>Tanggal beli<input name="purchaseDate" type="date" disabled={locked} defaultValue={asset?.purchaseDate ?? ''} /></label>
    <label>Harga beli (Rp)<input name="purchasePrice" type="number" min={0} disabled={locked} defaultValue={asset?.purchasePrice || ''} /></label>
    <label>Masa manfaat (tahun)<input name="usefulLifeYears" type="number" min={0.08} max={50} step="any" defaultValue={asset?.usefulLifeMonths ? asset.usefulLifeMonths / 12 : ''} placeholder="Kosong = tidak disusutkan" /></label>
    <label>Nilai sisa (Rp)<input name="salvageValue" type="number" min={0} defaultValue={asset?.salvageValue || ''} placeholder="0" /></label>
    {locked && <p className="text-sm text-muted md:col-span-2">Kategori, tanggal beli, dan harga mengikuti dokumen pembeliannya. Perubahan masa manfaat dan nilai sisa dibagi ke penyusutan bulan-bulan berikutnya.</p>}
    {options.data && <label>Dibiayai dari<select value={fundedBy} onChange={(event) => setFundedBy(event.target.value)}>{Object.entries(FUNDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
    {options.data && fundedBy === 'OPERATING' && <BookSelect options={options.data} value={book} onChange={setBook} />}
    <label>Vendor / toko<input name="vendor" maxLength={120} defaultValue={asset?.vendor ?? ''} /></label>
    <label>Garansi sampai<input name="warrantyUntil" type="date" defaultValue={asset?.warrantyUntil ?? ''} /></label>
    <label className="md:col-span-2">Catatan<input name="notes" maxLength={500} defaultValue={asset?.notes ?? ''} /></label>
  </Form>;
}
