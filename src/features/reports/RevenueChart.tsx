import { useState } from 'react';
import { rp } from '@/lib/format';

export interface RevenuePoint { date: string; revenue: number; transactions: number }

const compact = (value: number) => {
  const [unit, suffix] = value >= 1e9 ? [1e9, ' M'] : value >= 1e6 ? [1e6, ' jt'] : value >= 1e3 ? [1e3, ' rb'] : [1, ''];
  return (value / unit).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + suffix;
};
export const pointLabel = (date: string, long = false) => date.length === 7
  ? new Date(`${date}-01T00:00:00Z`).toLocaleDateString('id-ID', { month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' })
  : new Date(`${date}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: long ? 'long' : 'short', ...(long ? { year: 'numeric', weekday: 'long' } : {}), timeZone: 'UTC' });

/** Pendapatan per hari/bulan. Satu seri, satu warna; nilai tiap batang lewat tooltip (hover/fokus) dan tampilan tabel. */
export function RevenueChart({ points }: { points: RevenuePoint[] }) {
  const [active, setActive] = useState<number>();
  const largest = Math.max(1, ...points.map((point) => point.revenue));
  const magnitude = 10 ** Math.floor(Math.log10(largest / 4));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => largest <= 4 * factor * magnitude) ?? 10) * magnitude;
  const maximum = step * 4;
  const every = Math.ceil(points.length / 10);
  const point = active === undefined ? undefined : points[active];
  const position = active === undefined ? 0 : (active + 0.5) / points.length * 100;

  return <div className="rev-chart">
    <div className="rev-axis" aria-hidden>{[0, 1, 2, 3, 4].map((tick) => <span key={tick} style={{ bottom: `${tick * 25}%` }}>{compact(tick * step)}</span>)}</div>
    <div className="rev-plot" onPointerLeave={() => setActive(undefined)}>
      {[0, 1, 2, 3, 4].map((tick) => <i key={tick} className="rev-grid" style={{ bottom: `${tick * 25}%` }} aria-hidden />)}
      <ul>
        {points.map((row, index) => <li key={row.date} tabIndex={0} className={index === active ? 'on' : undefined}
          aria-label={`${pointLabel(row.date, true)}: ${rp(row.revenue)}, ${row.transactions} transaksi`}
          onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(undefined)}>
          {row.revenue > 0 && <b style={{ height: `${row.revenue / maximum * 100}%` }} />}
        </li>)}
      </ul>
      {point && <div className="rev-tip" aria-hidden style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}>
        <strong>{rp(point.revenue)}</strong><span>{pointLabel(point.date, true)}</span><span>{point.transactions} transaksi</span>
      </div>}
    </div>
    <div className="rev-labels" aria-hidden>{points.map((row, index) => <span key={row.date}>{index % every === 0 && <em>{pointLabel(row.date)}</em>}</span>)}</div>
  </div>;
}
