'use client';

import { ListPlus, Plus, Trash2 } from 'lucide-react';

export interface InventoryItem { name: string; qty: number; replacementPrice: number; condition?: string; assetId?: string | null; checkedAt?: string | null }
export type Draft = InventoryItem & { key: string };
export const toDraft = (item: InventoryItem): Draft => ({ ...item, key: crypto.randomUUID() });
const STANDARD = ['Kunci unit', 'Kartu akses', 'AC + remote', 'TV + remote', 'Kasur', 'Lemari', 'Kulkas', 'Sofa', 'Meja makan', 'Water heater'];
const CONDITIONS: Record<string, string> = { GOOD: 'Baik', DAMAGED: 'Rusak', MISSING: 'Hilang' };

/** Daftar barang di unit: nama, jumlah, harga ganti, dan (untuk unit nyata) kondisinya. */
export function InventoryEditor({ items, onChange, conditions = false }: { items: Draft[]; onChange: (items: Draft[]) => void; conditions?: boolean }) {
  const set = (key: string, change: Partial<InventoryItem>) => onChange(items.map((item) => (item.key === key ? { ...item, ...change } : item)));
  const blank = (name = '') => toDraft({ name, qty: 1, replacementPrice: 0, ...(conditions ? { condition: 'GOOD' } : {}) });
  const names = new Set(items.map((item) => item.name.trim().toLowerCase()));
  const columns = conditions ? 'md:grid-cols-[minmax(0,2fr)_5rem_minmax(0,1.2fr)_minmax(0,1fr)_auto]' : 'md:grid-cols-[minmax(0,2fr)_5rem_minmax(0,1.2fr)_auto]';
  return <div className="space-y-3 md:col-span-2">
    {items.map((item, index) => <div key={item.key} className={`grid grid-cols-2 items-end gap-2 border-b border-line pb-3 md:border-0 md:pb-0 ${columns}`}>
      <label className="col-span-2 md:col-span-1"><span className={index ? 'md:sr-only' : ''}>Barang</span><input required maxLength={80} value={item.name} onChange={(event) => set(item.key, { name: event.target.value })} placeholder="Mis. Sofa 2 dudukan" /></label>
      <label><span className={index ? 'md:sr-only' : ''}>Jumlah</span><input type="number" required min={1} max={999} value={item.qty || ''} onChange={(event) => set(item.key, { qty: Number(event.target.value) })} /></label>
      <label><span className={index ? 'md:sr-only' : ''}>Harga ganti (Rp)</span><input type="number" min={0} value={item.replacementPrice || ''} placeholder="0" onChange={(event) => set(item.key, { replacementPrice: Number(event.target.value) })} /></label>
      {conditions && <label><span className={index ? 'md:sr-only' : ''}>Kondisi</span><select value={item.condition} onChange={(event) => set(item.key, { condition: event.target.value })}>{Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
      <button type="button" className="btn s d" aria-label={`Hapus ${item.name || `barang ${index + 1}`}`} onClick={() => onChange(items.filter((row) => row.key !== item.key))}><Trash2 size={15} aria-hidden /></button>
    </div>)}
    {!items.length && <p className="text-sm text-muted">Belum ada barang.</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn s" disabled={items.length >= 100} onClick={() => onChange([...items, blank()])}><Plus size={15} aria-hidden />Tambah barang</button>
      <button type="button" className="btn s" onClick={() => onChange([...items, ...STANDARD.filter((name) => !names.has(name.toLowerCase())).map(blank)].slice(0, 100))}><ListPlus size={15} aria-hidden />Isi barang umum</button>
    </div>
  </div>;
}
