'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RotateCcw } from 'lucide-react';

export interface FilterValues { q: string; status: string; kind: string; from: string; to: string }
const EMPTY: FilterValues = { q: '', status: '', kind: '', from: '', to: '' };

/**
 * Nilai filter daftar dan query string-nya. `kind` dikirim dengan nama parameter kindKey (mis. type, method).
 * Pencarian awal bisa datang dari tautan: `?q=` di URL, atau `search` bila halaman mengaturnya sendiri. Hapus filter tetap mengosongkannya.
 * Dengan `?q=` saringan bawaan (mis. hanya yang belum selesai) dilewati, supaya yang dicari pasti ketemu walau sudah selesai.
 */
export function useFilters(initial: Partial<FilterValues> = {}, kindKey = 'type', search = '') {
  const [defaults] = useState<FilterValues>({ ...EMPTY, ...initial });
  const linked = useSearchParams().get('q') ?? '';
  const [values, setValues] = useState(linked && !search ? { ...EMPTY, q: linked } : { ...defaults, q: search || defaults.q });
  const params = new URLSearchParams();
  if (values.q.trim()) params.set('q', values.q.trim());
  if (values.status) params.set('status', values.status);
  if (values.kind) params.set(kindKey, values.kind);
  const invalid = !!values.from && !!values.to && values.from > values.to;
  // Periode terbalik tidak dikirim; pesannya tampil di baris filter.
  if (!invalid && values.from) params.set('from', values.from);
  if (!invalid && values.to) params.set('to', values.to);
  const changed = (Object.keys(EMPTY) as (keyof FilterValues)[]).some((key) => values[key] !== defaults[key]);
  return {
    values, params, invalid, changed,
    set: (patch: Partial<FilterValues>) => setValues((current) => ({ ...current, ...patch })),
    clear: () => setValues(defaults),
  };
}

type Options = Record<string, string> | [string, string][];
const entries = (options: Options) => Array.isArray(options) ? options : Object.entries(options);

export function ListFilters({ filters, search, status, statusAll = 'Semua status', kind, period = true, periodLabel = 'Periode' }: {
  filters: ReturnType<typeof useFilters>;
  search?: string;
  status?: Options;
  /** null: tidak ada pilihan "semua". */
  statusAll?: string | null;
  kind?: { label: string; options: Options };
  period?: boolean;
  periodLabel?: string;
}) {
  const { values, set, clear, changed, invalid } = filters;

  return <div className="list-filters" role="search">
    {search && <label className="grow">Cari<input type="search" placeholder={search} value={values.q} maxLength={100} onChange={(event) => set({ q: event.target.value })} /></label>}
    {status && <label>Status<select value={values.status} onChange={(event) => set({ status: event.target.value })}>
      {statusAll !== null && <option value="">{statusAll}</option>}
      {entries(status).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>}
    {kind && <label>{kind.label}<select value={values.kind} onChange={(event) => set({ kind: event.target.value })}>
      <option value="">Semua</option>{entries(kind.options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>}
    {period && <>
      <label>{periodLabel} dari<input type="date" value={values.from} onChange={(event) => set({ from: event.target.value })} /></label>
      <label>{periodLabel} sampai<input type="date" value={values.to} onChange={(event) => set({ to: event.target.value })} /></label>
    </>}
    {changed && <button type="button" className="btn" onClick={clear}><RotateCcw size={15} />Hapus filter</button>}
    {invalid && <p role="alert">Tanggal mulai tidak boleh setelah tanggal selesai.</p>}
  </div>;
}
