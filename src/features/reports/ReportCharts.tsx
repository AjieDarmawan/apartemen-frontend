import { rp, rpShort } from '@/lib/format';
import { Card, Empty } from '@/components/ui';
import { VerticalBarChart } from '@/features/dashboard/VerticalBarChart';
import { shiftDate } from '@/lib/period';
import type { ReportChart, ReportRow, ReportSeries } from './reportDefinitions';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TOP = 8;
const COUNT: ReportSeries[] = [{ label: 'Jumlah', color: '--pri', value: () => 1 }];
const short = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

/** Tanggal lokal company; nilai yang sudah berupa tanggal kalender tidak digeser zona waktu. */
const dayOf = (value: string, timeZone: string) => (value.length === 10 ? value : new Date(value).toLocaleDateString('en-CA', { timeZone }));
const hourOf = (value: string, timeZone: string) => Number(new Date(value).toLocaleString('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).slice(0, 2));

/** Periode pendek per hari, sedang per 7 hari, panjang per bulan. */
function buckets(from: string, to: string) {
  const days: string[] = [];
  for (let date = from; date <= to && days.length < 400; date = shiftDate(date, 1)) days.push(date);
  if (days.length <= 14) return days.map((date) => ({ from: date, to: date, label: short(date) }));
  if (days.length <= 70) return days.filter((_, index) => index % 7 === 0).map((date) => {
    const end = shiftDate(date, 6) < to ? shiftDate(date, 6) : to;
    return { from: date, to: end, label: date === end ? short(date) : date.slice(0, 7) === end.slice(0, 7) ? `${Number(date.slice(8))}–${short(end)}` : `${short(date)}–${short(end)}` };
  });
  return [...new Set(days.map((date) => date.slice(0, 7)))].map((month) => ({ from: `${month}-01`, to: `${month}-31`, label: `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(2, 4)}` }));
}

export function Legend({ series }: { series: ReportSeries[] }) {
  if (series.length < 2) return null;
  return <ul className="chart-legend">{series.map((row) => <li key={row.label}><span className="dot" style={{ background: `var(${row.color})` }} />{row.label}</li>)}</ul>;
}

/** Peringkat kelompok dengan batang bertumpuk; angka tiap bagian ditulis, jadi tidak bergantung pada warna. */
function Ranking({ chart, rows, series, top = TOP }: { chart: ReportChart & { kind: 'rank' }; rows: ReportRow[]; series: ReportSeries[]; top?: number }) {
  const groups = new Map<string, number[]>();
  for (const row of rows) {
    const key = chart.by(row);
    if (!key) continue;
    const values = groups.get(key) ?? series.map(() => 0);
    series.forEach((item, index) => { values[index]! += item.value(row); });
    groups.set(key, values);
  }
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const format = (value: number) => (chart.as === 'money' ? rp(value) : `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}${chart.suffix ?? ''}`);
  const list = [...groups].map(([label, values]) => ({ label, values, total: sum(values) })).filter((row) => row.total > 0)
    .sort((a, b) => (chart.sort ? chart.sort(b.values) - chart.sort(a.values) : 0) || b.total - a.total);
  if (!list.length) return <Empty>Belum ada data.</Empty>;
  const largest = Math.max(...list.map((row) => row.total));
  const rest = list.length - top;
  return <ul className="rank-chart">
    {list.slice(0, top).map((row) => {
      const parts = series.map((item, index) => ({ ...item, amount: row.values[index]! })).filter((item) => item.amount > 0);
      return <li key={row.label} title={`${row.label}: ${series.length > 1 ? parts.map((item) => `${item.label} ${format(item.amount)}`).join(', ') : format(row.total)}`}>
        <span className="rank-name">{row.label}</span>
        <b>{series.length > 1 ? parts.map((item) => `${format(item.amount)} ${item.label.charAt(0).toLowerCase()}${item.label.slice(1)}`).join(' · ') : format(row.total)}</b>
        <div className="rank-track" aria-hidden><div style={{ width: `${row.total / largest * 100}%` }}>{parts.map((item) => <i key={item.label} style={{ flex: item.amount, background: `var(${item.color})` }} />)}</div></div>
      </li>;
    })}
    {rest > 0 && <li className="rank-rest">+{rest} lainnya ada di {top < TOP ? 'rincian' : 'tabel'}</li>}
  </ul>;
}

function Columns({ chart, rows, series, range, timeZone }: { chart: ReportChart & { kind: 'trend' | 'hours' }; rows: ReportRow[]; series: ReportSeries[]; range?: { from: string; to: string }; timeZone: string }) {
  const slots = chart.kind === 'hours'
    ? Array.from({ length: 8 }, (_, index) => ({ label: `${index * 3}–${index * 3 + 3}`, has: (value: string) => Math.floor(hourOf(value, timeZone) / 3) === index }))
    : range ? buckets(range.from, range.to).map((slot) => ({ label: slot.label, has: (value: string) => { const day = dayOf(value, timeZone); return day >= slot.from && day <= slot.to; } })) : [];
  const columns = slots.map((slot) => {
    const inside = rows.filter((row) => { const at = chart.at(row); return !!at && slot.has(at); });
    return { label: slot.label, bars: series.map((item) => ({ name: item.label, color: item.color, count: inside.reduce((total, row) => total + item.value(row), 0) })) };
  });
  if (!columns.some((column) => column.bars.some((bar) => bar.count > 0))) return <Empty>Belum ada data.</Empty>;
  return <VerticalBarChart label={chart.title} columns={columns} format={chart.as === 'money' ? rpShort : undefined} wideAxis={chart.as === 'money'} />;
}

/** Isi satu grafik tanpa kartunya. `compact` = versi kecil untuk kartu dashboard. */
export function ChartBody({ chart, rows, range, timeZone, compact }: { chart: ReportChart; rows: ReportRow[]; range?: { from: string; to: string }; timeZone: string; compact?: boolean }) {
  const series = chart.series ?? COUNT;
  const used = chart.only ? rows.filter(chart.only) : rows;
  return chart.kind === 'rank' ? <Ranking chart={chart} rows={used} series={series} top={compact ? 5 : undefined} /> : <Columns chart={chart} rows={used} series={series} range={range} timeZone={timeZone} />;
}

/** Grafik di atas tabel laporan, dihitung dari baris yang sama sehingga ikut periode, filter, dan pencarian. */
export function ReportCharts({ charts, rows, range, timeZone }: { charts: ReportChart[]; rows: ReportRow[]; range?: { from: string; to: string }; timeZone: string }) {
  return <div className="report-charts">{charts.map((chart) => {
    return <Card key={chart.title} title={chart.title} subtitle={chart.note} actions={<Legend series={chart.series ?? COUNT} />}>
      <ChartBody chart={chart} rows={rows} range={range} timeZone={timeZone} />
    </Card>;
  })}</div>;
}
