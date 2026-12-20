'use client';

import { ListPlus, Plus, Trash2 } from 'lucide-react';
import { rp } from '@/lib/format';

export type Condition = 'GOOD' | 'DAMAGED' | 'MISSING';
export type InspectionItem = { key: string; name: string; condition: Condition; charge: number; /** Dari inventaris unit. */ qty?: number; price?: number };

const STANDARD_ITEMS = ['Kunci unit', 'Kartu akses', 'AC + remote', 'TV + remote', 'Kasur', 'Lemari', 'Kulkas', 'Kamar mandi'];
const MAX_ITEMS = 100; // batas backend

export const newItem = (name = ''): InspectionItem => ({ key: crypto.randomUUID(), name, condition: 'GOOD', charge: 0 });

/** Bentuk yang dikirim ke API. Biaya item berkondisi baik selalu 0 (backend juga mengabaikannya). */
export const inspectionPayload = (items: InspectionItem[]) => items.map(({ name, condition, charge }) => ({
  name: name.trim(), condition, charge: condition === 'GOOD' ? 0 : charge,
}));

export const damageTotal = (items: InspectionItem[]) => items.reduce((total, item) => total + (item.condition === 'GOOD' ? 0 : item.charge), 0);

export function InspectionItems({ items, onChange, charges = true }: { items: InspectionItem[]; onChange: (items: InspectionItem[]) => void; charges?: boolean }) {
  const update = (key: string, change: Partial<InspectionItem>) => onChange(items.map((item) => item.key === key ? { ...item, ...change } : item));
  const addStandard = () => {
    const existing = new Set(items.map((item) => item.name.trim().toLowerCase()));
    const additions = STANDARD_ITEMS.filter((name) => !existing.has(name.toLowerCase())).map((name) => newItem(name));
    onChange([...items, ...additions].slice(0, MAX_ITEMS));
  };
  const full = items.length >= MAX_ITEMS;
  const damaged = items.filter((item) => item.condition !== 'GOOD').length;

  return <div className="space-y-3 md:col-span-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-[13px] font-semibold text-muted">Item inspeksi {items.length > 0 && `(${items.length} item${damaged ? `, ${damaged} bermasalah` : ''})`}</span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn s" disabled={full} onClick={addStandard}><ListPlus size={15} />Item standar</button>
        <button type="button" className="btn s" disabled={full} onClick={() => onChange([...items, newItem()])}><Plus size={15} />Tambah item</button>
      </div>
    </div>
    {items.length === 0 ? <p className="text-sm text-muted">Belum ada item. Tambahkan item yang diperiksa di unit.</p>
      : <ul className="space-y-2">
        {items.map((item, index) => {
          const good = item.condition === 'GOOD';
          return <li key={item.key} className={`grid items-end gap-2 ${charges ? 'grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.3fr)_auto]' : 'grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_auto]'}`}>
            <label>{index === 0 ? 'Nama item' : <span className="sr-only">Nama item</span>}
              <input value={item.name} onChange={(event) => update(item.key, { name: event.target.value })} required maxLength={80} placeholder="mis. AC kamar" aria-label={`Nama item ${index + 1}`} />
            </label>
            <label>{index === 0 ? 'Kondisi' : <span className="sr-only">Kondisi</span>}
              <select value={item.condition} aria-label={`Kondisi item ${index + 1}`} onChange={(event) => {
                const condition = event.target.value as Condition;
                update(item.key, { condition, charge: condition === 'GOOD' ? 0 : item.charge || (charges && good ? (item.price ?? 0) * (item.qty ?? 1) : 0) });
              }}>
                <option value="GOOD">Baik</option><option value="DAMAGED">Rusak</option><option value="MISSING">Hilang</option>
              </select>
            </label>
            {charges && <label>{index === 0 ? 'Biaya (Rp)' : <span className="sr-only">Biaya</span>}
              <input type="number" min={0} step={1000} value={good ? 0 : item.charge} disabled={good} aria-label={`Biaya item ${index + 1}`}
                onChange={(event) => update(item.key, { charge: Math.max(0, Math.trunc(event.target.valueAsNumber || 0)) })} />
            </label>}
            <button type="button" className="btn s d" aria-label={`Hapus item ${item.name || index + 1}`} onClick={() => onChange(items.filter((row) => row.key !== item.key))}><Trash2 size={15} /></button>
            {((item.qty ?? 1) > 1 || (charges && !!item.price)) && <small className="col-span-full text-muted">{[(item.qty ?? 1) > 1 && `${item.qty} buah`, charges && item.price && `harga ganti ${rp(item.price)}`].filter(Boolean).join(' · ')}</small>}
          </li>;
        })}
      </ul>}
    {charges && damaged > 0 && <p className="text-right text-sm">Total biaya kerusakan <b>{rp(damageTotal(items))}</b></p>}
  </div>;
}
