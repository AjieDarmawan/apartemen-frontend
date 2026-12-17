import type { CSSProperties } from 'react';

interface ChartColumn {
  label: string;
  highlight?: boolean;
  bars: { name: string; count: number; color: string; striped?: boolean }[];
}

export function VerticalBarChart({ label, columns, format = (value: number) => value.toLocaleString('id-ID'), wideAxis = false }: { label: string; columns: ChartColumn[]; format?: (value: number) => string; wideAxis?: boolean }) {
  const largest = Math.max(0, ...columns.flatMap(({ bars }) => bars.map(({ count }) => count)));
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, largest / 4)));
  const step = ([1, 2, 3, 5, 10].find((factor) => largest <= 4 * factor * magnitude) ?? 10) * magnitude;
  const maximum = 4 * step;
  const ticks = [0, step, step * 2, step * 3, maximum];

  return <div className="bar-chart-scroll" role="region" aria-label={label} tabIndex={0}>
    <div className={`bar-chart${wideAxis ? ' wide-axis' : ''}${columns.length * Math.max(1, columns[0]?.bars.length ?? 1) > 8 ? ' dense' : ''}`} style={{ '--columns': columns.length } as CSSProperties}>
      <div className="bar-axis" aria-hidden>
        {ticks.map((tick) => <span key={tick} style={{ bottom: `${tick / maximum * 100}%` }}>{format(tick)}</span>)}
      </div>
      <div className="bar-grid" aria-hidden>
        {ticks.map((tick) => <i key={tick} style={{ bottom: `${tick / maximum * 100}%` }} />)}
      </div>
      <ul className="bar-groups">
        {columns.map(({ label, bars, highlight }) => (
          <li key={label} className={highlight ? 'current' : undefined} title={`${label}: ${bars.map((bar) => `${bar.name} ${format(bar.count)}`).join(', ')}`}>
            <div className="bar-columns">
              {bars.map(({ name, count, color, striped }) => (
                <div key={name} className={striped ? 'chart-column striped' : 'chart-column'} style={{ '--bar-color': `var(${color})`, height: `${count / maximum * 100}%` } as CSSProperties}>
                  <span aria-hidden>{format(count)}</span>
                  <span className="sr-only">{name}: {format(count)}</span>
                </div>
              ))}
            </div>
            <span className="bar-label">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  </div>;
}
