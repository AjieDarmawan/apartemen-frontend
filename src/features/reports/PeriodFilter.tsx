'use client';

import type { ReactNode } from 'react';
import { useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import type { Period } from '@/lib/period';

/** Baris filter laporan: tanggal dari/sampai dan properti (bila lebih dari satu). Tanpa `range`, tanggal tidak tampil. */
export function PeriodFilter({ range, onRange, propertyId, onProperty, children }: {
  range?: Period; onRange: (range: Period) => void;
  propertyId: string; onProperty: (id: string) => void; children?: ReactNode;
}) {
  const { can } = useAuth();
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  return <div className="report-filters">
    {range && <>
      <label>Dari tanggal<input type="date" value={range.from} max={range.to} onChange={(event) => onRange({ ...range, from: event.target.value })} /></label>
      <label>Sampai tanggal<input type="date" value={range.to} min={range.from} onChange={(event) => onRange({ ...range, to: event.target.value })} /></label>
    </>}
    {(properties.data?.length ?? 0) > 1 && <label>Properti<select value={propertyId} onChange={(event) => onProperty(event.target.value)}>
      <option value="">Semua properti</option>{properties.data!.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>}
    {children}
  </div>;
}
