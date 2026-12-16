'use client';

import type { ReactNode } from 'react';
import { useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { pastPresets, schedulePresets, type Period } from '@/lib/period';

/** Baris filter laporan: periode cepat, tanggal, dan properti (bila lebih dari satu). Tanpa `range`, pilihan periode tidak tampil. */
export function PeriodFilter({ today, range, onRange, propertyId, onProperty, upcoming = false, children }: {
  upcoming?: boolean; today: string; range?: Period; onRange: (range: Period) => void;
  propertyId: string; onProperty: (id: string) => void; children?: ReactNode;
}) {
  const { can } = useAuth();
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  return <div className="report-filters">
    {range && <>
      <div className="tabs" role="group" aria-label="Pilihan periode">{(upcoming ? schedulePresets(today) : pastPresets(today)).map((option) => {
        const on = option.from === range.from && option.to === range.to;
        return <button key={option.label} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => onRange({ from: option.from, to: option.to })}>{option.label}</button>;
      })}</div>
      <label>Dari<input type="date" value={range.from} max={range.to} onChange={(event) => onRange({ ...range, from: event.target.value })} /></label>
      <label>Sampai<input type="date" value={range.to} min={range.from} onChange={(event) => onRange({ ...range, to: event.target.value })} /></label>
    </>}
    {(properties.data?.length ?? 0) > 1 && <label>Properti<select value={propertyId} onChange={(event) => onProperty(event.target.value)}>
      <option value="">Semua properti</option>{properties.data!.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>}
    {children}
  </div>;
}
