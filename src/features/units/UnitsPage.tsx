'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUnits } from './useUnits';
import { StatusLegend, UnitBoard } from './UnitBoard';
import { UnitDialog } from './UnitDialog';
import { Card, Chip, Empty, ErrorState, Loading, PageHeader } from '../../components/ui';
import { UNIT_STATUS, fd } from '../../lib/format';

export function UnitsPage() {
  const q = useUnits();
  const params = useSearchParams();
  const [open, setOpen] = useState<string | null>(null);
  const f = { q: params.get('q') ?? '', tower: params.get('tower') ?? '', type: params.get('type') ?? '', status: params.get('status') ?? '', view: params.get('view') ?? 'board' };
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); window.history.replaceState(null, '', p.size ? '?' + p : window.location.pathname); };

  const units = q.data?.units ?? [];
  const towers = useMemo(() => [...new Map(units.map((u) => [u.tower.id, u.tower])).values()], [units]);
  const types = useMemo(() => [...new Map(units.map((u) => [u.unitType.id, u.unitType])).values()], [units]);
  const match = (u: (typeof units)[number]) =>
    (!f.q || u.number.toLowerCase().includes(f.q.toLowerCase())) && (!f.tower || u.tower.id === f.tower) && (!f.type || u.unitType.id === f.type) && (!f.status || u.status === f.status);
  const filtered = units.filter(match);

  return (
    <>
      <PageHeader title="Unit" subtitle={q.data ? `${q.data.meta.total} unit · ${q.data.meta.counts.AVAILABLE ?? 0} tersedia hari ini` : undefined}
        actions={<div className="seg">{[['board', 'Papan'], ['list', 'Daftar']].map(([k, l]) => <button key={k} className={f.view === k ? 'on' : ''} onClick={() => set('view', k === 'board' ? '' : k!)}>{l}</button>)}</div>} />
      <div className="filters">
        <input id="uq" placeholder="Nomor unit" value={f.q} onChange={(e) => set('q', e.target.value)} aria-label="Cari nomor unit" />
        <select id="ut" value={f.tower} onChange={(e) => set('tower', e.target.value)} aria-label="Tower"><option value="">Semua tower</option>{towers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select id="uy" value={f.type} onChange={(e) => set('type', e.target.value)} aria-label="Tipe unit"><option value="">Semua tipe</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select id="us" value={f.status} onChange={(e) => set('status', e.target.value)} aria-label="Status"><option value="">Semua status</option>{Object.entries(UNIT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      </div>
      {q.isLoading && <Loading />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {q.data && (f.view === 'board' ? (
        <Card title="Papan status" subtitle={`${filtered.length} unit cocok dengan filter`} actions={<StatusLegend counts={q.data.meta.counts} active={f.status} onPick={(s) => set('status', f.status === s ? '' : s)} />}>
          <UnitBoard units={units.filter((u) => !f.tower || u.tower.id === f.tower)} highlight={match} onOpen={setOpen} />
        </Card>
      ) : (
        <Card>
          {filtered.length ? (
            <div className="scroll"><table className="stack"><thead><tr><th>Unit</th><th>Tipe</th><th>Tower / lantai</th><th className="n">Luas</th><th>Penghuni / booking berikutnya</th><th>Status</th><th /></tr></thead><tbody>
              {filtered.map((u) => {
                const s = UNIT_STATUS[u.status]!;
                return (
                  <tr key={u.id}>
                    <td><b>{u.number}</b></td><td>{u.unitType.name}</td><td>{u.tower.name} · Lt {u.floor}</td><td className="n">{u.areaM2} m²</td>
                    <td>{u.currentBooking ? `${u.currentBooking.guestName} · s/d ${fd(u.currentBooking.endDate)}` : u.nextBooking ? `${u.nextBooking.code} · mulai ${fd(u.nextBooking.startDate)}` : '—'}</td>
                    <td><Chip color={s.color}>{s.label}</Chip></td>
                    <td><button className="btn s" onClick={() => setOpen(u.id)}>Detail</button></td>
                  </tr>
                );
              })}
            </tbody></table></div>
          ) : <Empty>Tidak ada unit yang cocok</Empty>}
        </Card>
      ))}
      <UnitDialog id={open} onClose={() => setOpen(null)} />
    </>
  );
}
