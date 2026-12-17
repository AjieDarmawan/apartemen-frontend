'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Check, LayoutGrid, List, Plus, Search, Tag } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useUnits } from './useUnits';
import { StatusLegend, UnitBoard } from './UnitBoard';
import { UnitFormDialog } from './UnitFormDialog';
import { UnitDialog } from './UnitDialog';
import { Card, Chip, Empty, ErrorState, Loading, PageHeader, useToast } from '../../components/ui';
import { patch } from '../../lib/api';
import type { UnitRow } from './types';
import { useAuth } from '../../lib/auth';
import { UNIT_STATUS, fd } from '../../lib/format';

export function UnitsPage() {
  const { can } = useAuth();
  const q = useUnits();
  const [adding, setAdding] = useState(false);
  const params = useSearchParams();
  const [open, setOpen] = useState<string | null>(null);
  const filters = {
    q: params.get('q') ?? '', tower: params.get('tower') ?? '',
    type: params.get('type') ?? '', status: params.get('status') ?? '', block: params.get('block') ?? '',
  };
  const list = params.get('view') === 'list';

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, '', next.size ? '?' + next : window.location.pathname);
  }

  const units = q.data?.units ?? [];
  const towers = [...new Map(units.map((u) => [u.tower.id, u.tower])).values()];
  const types = [...new Map(units.map((u) => [u.unitType.id, u.unitType])).values()];
  const blocks = [...new Set(units.map((u) => u.block).filter((block): block is string => !!block))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  const matchingLocation = units.filter((u) =>
    u.number.toLowerCase().includes(filters.q.trim().toLowerCase()) &&
    (!filters.tower || filters.tower === u.tower.id) &&
    (!filters.type || filters.type === u.unitType.id) &&
    (!filters.block || filters.block === u.block));
  const counts: Record<string, number> = {};
  for (const unit of matchingLocation) counts[unit.status] = (counts[unit.status] ?? 0) + 1;
  const filtered = matchingLocation.filter((u) => !filters.status || u.status === filters.status);

  return <>
    <PageHeader title="Status unit" subtitle={q.data ? `${q.data.meta.total} unit · ${q.data.meta.counts.AVAILABLE ?? 0} kosong, siap disewa` : undefined}
      actions={<><div className="seg" role="group" aria-label="Tampilan unit">
        <button className={!list ? 'on' : ''} aria-pressed={!list} onClick={() => set('view', '')}><LayoutGrid size={16} aria-hidden /> Papan</button>
        <button className={list ? 'on' : ''} aria-pressed={list} onClick={() => set('view', 'list')}><List size={16} aria-hidden /> Daftar</button>
      </div>
        {can('property.manage') && <Link className="btn" href="/properti"><Tag size={16} aria-hidden />Atur harga</Link>}
        {can('unit.manage') && <button className="btn p" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Tambah unit</button>}
      </>} />
    {can('unit.status.update') && <CleaningUnits units={units.filter((unit) => unit.operationalStatus === 'CLEANING')} />}
    <Card className="unit-controls">
      <div className="unit-filters">
        <label><span className="sr-only">Nomor unit</span>
          <span className="unit-search"><Search size={17} aria-hidden />
            <input placeholder="Cari nomor unit…" value={filters.q} onChange={(e) => set('q', e.target.value)} />
          </span>
        </label>
        <label><span className="sr-only">Tower</span><select value={filters.tower} onChange={(e) => set('tower', e.target.value)}>
          <option value="">Semua tower</option>{towers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select></label>
        <label><span className="sr-only">Tipe unit</span><select value={filters.type} onChange={(e) => set('type', e.target.value)}>
          <option value="">Semua tipe</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select></label>
        {blocks.length > 0 && <label><span className="sr-only">Blok</span><select value={filters.block} onChange={(e) => set('block', e.target.value)}>
          <option value="">Semua blok</option>{blocks.map((block) => <option key={block} value={block}>{block}</option>)}
        </select></label>}
      </div>
      {q.data && <div className="unit-filter-status">
        <StatusLegend counts={counts} active={filters.status} onPick={(key) => set('status', filters.status === key ? '' : key)} />
        <small role="status">{filtered.length} dari {units.length} unit</small>
      </div>}
    </Card>
    {q.isLoading && <Loading />}
    {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
    {q.data && (!filtered.length ? <Card><Empty>Tidak ada unit yang cocok dengan filter.</Empty></Card> : list ? (
      <Card className="unit-list">
        <div className="scroll"><table className="stack"><thead><tr>
          <th>Unit</th><th>Tower / blok / lantai</th><th className="n">Luas</th><th>Penghuni / booking berikutnya</th><th>Status</th><th>Aksi</th>
        </tr></thead><tbody>
          {filtered.map((unit) => (
            <tr key={unit.id}>
              <td data-l="Unit"><b>{unit.number}</b><small>{unit.unitType.name}</small></td>
              <td data-l="Lokasi">{unit.tower.name}{unit.block ? ` · ${unit.block}` : ''} · Lt {unit.floor}</td>
              <td data-l="Luas" className="n">{unit.areaM2} m²</td>
              <td data-l="Booking">{unit.currentBooking ? `${unit.currentBooking.guestName} · s/d ${fd(unit.currentBooking.endDate)}` : unit.nextBooking ? `${unit.nextBooking.code} · mulai ${fd(unit.nextBooking.startDate)}` : '—'}</td>
              <td data-l="Status"><Chip color={UNIT_STATUS[unit.status]!.color}>{UNIT_STATUS[unit.status]!.label}</Chip></td>
              <td data-l="Aksi"><button className="btn s" aria-label={`Detail ${unit.number}`} onClick={() => setOpen(unit.id)}>Detail <ArrowUpRight size={14} aria-hidden /></button></td>
            </tr>
          ))}
        </tbody></table></div>
      </Card>
    ) : <UnitBoard units={filtered} onOpen={setOpen} />)}
    {adding && <UnitFormDialog onClose={() => setAdding(false)} />}
    <UnitDialog id={open} onClose={() => setOpen(null)} />
  </>;
}

/** Unit yang kosong tapi belum bisa disewakan karena belum ditandai siap huni. Cukup satu klik setelah dicek. */
function CleaningUnits({ units }: { units: UnitRow[] }) {
  const toast = useToast();
  const client = useQueryClient();
  const ready = useMutation({
    mutationFn: (unit: UnitRow) => patch(`/units/${unit.id}/status`, { status: 'READY' }),
    onSuccess: (_, unit) => { toast(`Unit ${unit.number} siap huni`); return client.invalidateQueries(); },
    onError: (error) => toast(error.message, true),
  });
  if (!units.length) return null;
  return <Card title={`${units.length} unit menunggu dibersihkan`} subtitle="Belum bisa ditempati. Setelah bersih dan dicek, klik Tandai siap huni." className="mb-4">
    <ul className="clean-list">{units.map((unit) => <li key={unit.id}><b>{unit.number}</b>
      <button type="button" className="btn s p" aria-label={`Tandai unit ${unit.number} siap huni`} disabled={ready.isPending} onClick={() => ready.mutate(unit)}><Check size={15} aria-hidden />Tandai siap huni</button></li>)}</ul>
  </Card>;
}
