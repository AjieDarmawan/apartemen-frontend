import { fd } from '@/lib/format';
import type { Booking } from './types';

export function datePlus(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function BookingCalendar({ rows, from, to }: { rows: Booking[]; from: string; to: string }) {
  const days: string[] = [];
  for (let day = from; day < to && days.length < 31; day = datePlus(day, 1)) days.push(day);
  const units = [...new Set(rows.map((row) => row.unit.number))].sort((first, second) => first.localeCompare(second, 'id', { numeric: true }));
  if (!days.length || !units.length) return null;

  return <div className="mb-5 overflow-auto rounded-panel border border-line" tabIndex={0} role="region" aria-label="Kalender booking per unit">
    <table className="w-full min-w-max">
      <thead><tr><th className="sticky left-0 z-10 bg-surface" scope="col">Unit</th>{days.map((day) => <th className="min-w-24" scope="col" key={day}>{fd(day)}</th>)}</tr></thead>
      <tbody>{units.map((unit) => <tr key={unit}>
        <th scope="row" className="sticky left-0 z-10 bg-surface">{unit}</th>
        {days.map((day) => {
          const occupying = rows.filter((row) => row.unit.number === unit && row.startDate <= day && day < row.endDate && !['DRAFT', 'CANCELLED', 'EXPIRED'].includes(row.status));
          return <td className="align-top" key={day}>{occupying.map((row) => (
            <span key={row.id} className="mb-1 block rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary"
              title={`${row.guest.fullName} · ${row.status}`}>{row.code}</span>
          ))}</td>;
        })}
      </tr>)}</tbody>
    </table>
    {days.at(-1) && datePlus(days.at(-1)!, 1) < to && <p className="p-3 text-sm text-muted">Pilih periode hingga 31 hari untuk melihat semua tanggal di kalender.</p>}
  </div>;
}
