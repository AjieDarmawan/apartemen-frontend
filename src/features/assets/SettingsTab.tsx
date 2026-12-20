'use client';

import { Card, useToast } from '@/components/ui';
import { Form, NumberField, QueryState, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { ASSET_CATEGORIES } from './labels';

/** Umur pakai bawaan per kategori dan batas harga barang yang disarankan menjadi aset. */
export function SettingsTab() {
  const toast = useToast();
  const settings = useResource<{ assets: { capitalizeAbove: number; usefulLife: Record<string, number> } }>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', { assets: { capitalizeAbove: NumberField(form, 'capitalizeAbove'), usefulLife: Object.fromEntries(Object.keys(ASSET_CATEGORIES).map((key) => [key, NumberField(form, key)])) } }), () => toast('Pengaturan penyusutan disimpan'));
  const value = settings.data?.assets;
  return <Card title="Penyusutan" subtitle="Dipakai untuk aset yang dibeli berikutnya. Umur pakai aset yang sudah terdaftar diubah di kartu asetnya.">
    <QueryState pending={settings.isPending} error={settings.error}>{value && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
      <label className="md:col-span-2">Sarankan dicatat sebagai aset bila harga satuan mulai (Rp)<input name="capitalizeAbove" type="number" required min={0} defaultValue={value.capitalizeAbove} /></label>
      <h3 className="font-bold md:col-span-2">Umur pakai bawaan (bulan)</h3>
      {Object.entries(ASSET_CATEGORIES).map(([key, label]) => <label key={key}>{label}<input name={key} type="number" required min={1} max={600} defaultValue={value.usefulLife[key]} /></label>)}
    </Form>}</QueryState>
  </Card>;
}
