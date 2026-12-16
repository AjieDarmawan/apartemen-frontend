'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { pastPresets, schedulePresets, todayIn } from '@/lib/period';

export interface FilterValues { q: string; status: string; kind: string; from: string; to: string }
const EMPTY: FilterValues = { q: '', status: '', kind: '', from: '', to: '' };

/**
 * Nilai filter daftar dan query string-nya. `kind` dikirim dengan nama parameter kindKey (mis. type, method).
 * `search` mengisi pencarian awal (dari tautan); Reset tetap mengosongkannya.
 */
export function useFilters(initial: Partial<FilterValues> = {}, kindKey = 'type', search = '') {
  const [defaults] = useState<FilterValues>({ ...EMPTY, ...initial });
  const [values, setValues] = useState({ ...defaults, q: search || defaults.q });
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

export function ListFilters({ filters, search, status, statusAll = 'Semua status', kind, period = 'past', periodLabel = 'Periode' }: {
  filters: ReturnType<typeof useFilters>;
  search?: string;
  status?: Options;
  /** null: tidak ada pilihan "semua". */
  statusAll?: string | null;
  kind?: { label: string; options: Options };
  period?: 'past' | 'schedule' | false;
  periodLabel?: string;
}) {
  const { user } = useAuth();
  const { values, set, clear, changed, invalid } = filters;
  const [custom, setCustom] = useState(false);
  const today = todayIn(user?.company?.timezone);
  const presets = period === 'schedule' ? schedulePresets(today) : pastPresets(today);
  const preset = presets.find((row) => row.from === values.from && row.to === values.to);
  const dated = !!values.from || !!values.to;
  const choice = custom || (dated && !preset) ? 'custom' : preset?.label ?? '';

  return <div className="list-filters" role="search">
    {search && <label className="grow">Cari<input type="search" placeholder={search} value={values.q} maxLength={100} onChange={(event) => set({ q: event.target.value })} /></label>}
    {status && <label>Status<select value={values.status} onChange={(event) => set({ status: event.target.value })}>
      {statusAll !== null && <option value="">{statusAll}</option>}
      {entries(status).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>}
    {kind && <label>{kind.label}<select value={values.kind} onChange={(event) => set({ kind: event.target.value })}>
      <option value="">Semua</option>{entries(kind.options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>}
    {period && <label>{periodLabel}<select value={choice} onChange={(event) => {
      const next = presets.find((row) => row.label === event.target.value);
      setCustom(event.target.value === 'custom');
      if (next) set({ from: next.from, to: next.to });
      else if (!event.target.value) set({ from: '', to: '' });
    }}>
      <option value="">Semua tanggal</option>
      {presets.map((row) => <option key={row.label}>{row.label}</option>)}
      <option value="custom">Pilih tanggal…</option>
    </select></label>}
    {period && choice === 'custom' && <>
      <label>Dari<input type="date" value={values.from} onChange={(event) => set({ from: event.target.value })} /></label>
      <label>Sampai<input type="date" value={values.to} onChange={(event) => set({ to: event.target.value })} /></label>
    </>}
    {changed && <button type="button" className="btn" onClick={() => { setCustom(false); clear(); }}><RotateCcw size={15} />Reset</button>}
    {invalid && <p role="alert">Tanggal mulai tidak boleh setelah tanggal selesai.</p>}
  </div>;
}
