import { Building2 } from 'lucide-react';
import { UNIT_STATUS } from '../../lib/format';
import { cssVar } from '../../components/ui';
import type { UnitRow } from './types';

export function StatusLegend({ counts, active, onPick }: { counts: Record<string, number>; active?: string; onPick: (status: string) => void }) {
  return <div className="legend" role="group" aria-label="Filter status unit">
    {Object.entries(UNIT_STATUS).map(([key, { color, label }]) => (
      <button key={key} className={active === key ? 'on' : ''} style={cssVar(color)} onClick={() => onPick(key)} aria-pressed={active === key}>
        <i aria-hidden />{label} <b>{counts[key] ?? 0}</b>
      </button>
    ))}
  </div>;
}

export function UnitBoard({ units, onOpen }: { units: UnitRow[]; onOpen: (id: string) => void }) {
  const towers = new Map<string, { name: string; floors: Map<number, UnitRow[]>; count: number }>();
  for (const unit of units) {
    let tower = towers.get(unit.tower.id);
    if (!tower) {
      tower = { name: unit.tower.name, floors: new Map(), count: 0 };
      towers.set(unit.tower.id, tower);
    }
    const floor = tower.floors.get(unit.floor);
    if (floor) floor.push(unit);
    else tower.floors.set(unit.floor, [unit]);
    tower.count++;
  }

  return <div className="unit-board">
    {[...towers].map(([id, tower]) => (
      <section className="unit-tower" key={id}>
        <header><Building2 size={19} aria-hidden /><h2>{tower.name}</h2><span>{tower.count} unit</span></header>
        {[...tower.floors].sort(([a], [b]) => b - a).map(([number, rooms]) => (
          <section className="unit-floor" key={number} aria-label={`Lantai ${number}`}>
            <h3>Lantai {number}</h3>
            <div className="unit-tiles">
              {rooms.map((unit) => {
                const status = UNIT_STATUS[unit.status]!;
                return <button key={unit.id} className="unit-tile" style={cssVar(status.color)} onClick={() => onOpen(unit.id)}>
                  <span className="unit-tile-heading"><strong>{unit.number}</strong><span className="unit-tile-type">{unit.block ? `${unit.block} · ` : ''}{unit.unitType.name}</span></span>
                  <span className="unit-tile-status">{status.label}</span>
                </button>;
              })}
            </div>
          </section>
        ))}
      </section>
    ))}
  </div>;
}
