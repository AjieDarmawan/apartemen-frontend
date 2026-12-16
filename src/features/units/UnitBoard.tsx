import { UNIT_STATUS } from '../../lib/format';
import { cssVar } from '../../components/ui';
import type { UnitRow } from './types';

const CLS: Record<string, string> = { AVAILABLE: 'Available' };

export function StatusLegend({ counts, active, onPick }: { counts: Record<string, number>; active?: string; onPick: (s: string) => void }) {
  return (
    <div className="legend" role="group" aria-label="Filter status unit">
      {Object.entries(UNIT_STATUS).map(([k, v]) => (
        <button key={k} className={active === k ? 'on' : ''} style={cssVar(v.color)} onClick={() => onPick(k)} aria-pressed={active === k}>
          <i />{v.label} <b>{counts[k] ?? 0}</b>
        </button>
      ))}
    </div>
  );
}

/** Papan status: tower → lantai (atas ke bawah) → unit. */
export function UnitBoard({ units, highlight, onOpen }: { units: UnitRow[]; highlight?: (u: UnitRow) => boolean; onOpen: (id: string) => void }) {
  const towers = [...new Map(units.map((u) => [u.tower.id, u.tower])).values()];
  return (
    <div className="board">
      {towers.map((t) => {
        const tu = units.filter((u) => u.tower.id === t.id);
        const floors = [...new Set(tu.map((u) => u.floor))].sort((a, b) => b - a);
        return (
          <div className="tower" key={t.id}>
            <h3>{t.name}<span className="sub">{tu.filter((u) => u.status === 'OCCUPIED').length}/{tu.length} terisi</span></h3>
            {floors.map((f) => (
              <div className="fl" key={f}>
                <span>Lt {f}</span>
                <div className="cells">
                  {tu.filter((u) => u.floor === f).map((u) => {
                    const s = UNIT_STATUS[u.status]!;
                    const dim = highlight && !highlight(u);
                    return (
                      <button key={u.id} className={`u ${CLS[u.status] ?? ''}${dim ? ' dim' : ''}`} style={cssVar(s.color)} onClick={() => onOpen(u.id)}
                        aria-label={`Unit ${u.number}, ${s.label}`} title={u.currentBooking ? `${u.currentBooking.guestName} s/d ${u.currentBooking.endDate}` : s.label}>
                        {u.number.split('-')[1]}<small>{u.unitType.name}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
