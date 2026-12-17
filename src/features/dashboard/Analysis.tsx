import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CircleAlert, CircleCheck, Maximize2, TriangleAlert } from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Card, Empty, ErrorState, Loading } from '@/components/ui';
import { get } from '@/lib/api';
import { fd } from '@/lib/format';
import type { Period } from '@/lib/period';
import { ReportCardChart } from './ReportCardChart';
import { ReportPopup } from './ReportPopup';
import { change, insightsOf, reportCards, type Analytics, type Insight, type ReportCard } from './analytics';

const TONES = { bad: { icon: CircleAlert, label: 'Perlu ditindak' }, warn: { icon: TriangleAlert, label: 'Perhatikan' }, good: { icon: CircleCheck, label: 'Baik' } } as const;

function InsightRow({ insight: { tone, title, detail }, onOpen }: { insight: Insight; onOpen: () => void }) {
  const { icon: Icon, label } = TONES[tone];
  return <li><button type="button" className={`insight ${tone}`} aria-haspopup="dialog" onClick={onOpen}>
    <Icon size={18} aria-hidden />
    <span><b><span className="sr-only">{label}: </span>{title}</b><small>{detail}</small></span>
  </button></li>;
}

function Trend({ trend }: { trend: NonNullable<ReportCard['trend']> }) {
  const percent = trend.points && trend.before ? Math.round((trend.now - trend.before) * 10) / 10 : change(trend.now, trend.before);
  if (percent === null) return null;
  if (percent === 0) return <small>sama dengan periode sebelumnya</small>;
  const tone = !trend.good ? '' : (percent > 0) === (trend.good === 'up') ? ' up' : ' down';
  return <span className={`trend${tone}`}>{percent > 0 ? <ArrowUpRight size={14} aria-hidden /> : <ArrowDownRight size={14} aria-hidden />}
    <span className="sr-only">{percent > 0 ? 'naik' : 'turun'} </span>{Math.abs(percent).toLocaleString('id-ID')}{trend.points ? ' poin persen' : '%'}</span>;
}

/** Kartu grafik satu laporan; klik di mana saja membuka rinciannya. */
function ReportTile({ card: { href, title, icon: Icon, label, value, trend }, range, propertyId, onOpen }: { card: ReportCard; range: Period; propertyId: string; onOpen: () => void }) {
  const page = href.split('?')[0]!;
  return <article className={`report-tile${page === '/laporan/keuangan-gedung' ? ' wide' : ''}`} onClick={onOpen}>
    <header className="report-tile-head"><Icon size={17} aria-hidden /><h3>{title}</h3>
      <button type="button" className="ib" aria-haspopup="dialog" aria-label={`Lihat rincian ${title}`} title="Lihat rincian"><Maximize2 size={15} aria-hidden /></button></header>
    <div className="report-tile-main"><small>{label}</small><strong>{value}</strong>{trend && <Trend trend={trend} />}</div>
    <ReportCardChart page={page} range={range} propertyId={propertyId} />
  </article>;
}

/** Analisa otomatis dan grafik semua menu Laporan, dibandingkan dengan periode sebelumnya yang sama panjang. */
export function Analysis({ range, propertyId }: { range: Period; propertyId: string }) {
  const path = `/dashboard/analytics?${new URLSearchParams({ ...range, ...(propertyId ? { propertyId } : {}) })}`;
  const { data, error, isPending, isPlaceholderData, refetch } = useQuery({
    queryKey: ['dashboard', 'analytics', path], queryFn: async () => (await get<Analytics>(path)).data, placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<string | null>(null);
  if (isPending) return <Loading />;
  if (error) return <ErrorState error={error} retry={() => refetch()} />;
  const insights = insightsOf(data);
  const cards = reportCards(data);
  const page = (href: string | null) => href?.split('?')[0];
  return <div className={isPlaceholderData ? 'report-body stale' : 'report-body'} aria-busy={isPlaceholderData}>
    <Card title="Analisa" subtitle="Merah: segera ditindak. Kuning: perlu diperhatikan. Hijau: baik.">
      {insights.length ? <ul className="insights">{insights.map((row) => <InsightRow key={row.title} insight={row} onOpen={() => setOpen(row.href)} />)}</ul> : <Empty>Belum ada yang perlu diperhatikan pada periode ini.</Empty>}
    </Card>
    <Card title="Grafik semua laporan" subtitle={`Klik grafik untuk melihat rinciannya. Data ${fd(data.period.from, true)} – ${fd(data.period.to, true)}. Persen naik atau turun dihitung terhadap ${fd(data.previous.from, true)} – ${fd(data.previous.to, true)}`}>
      <div className="report-tiles">{cards.map((card) => <ReportTile key={card.href} card={card} range={range} propertyId={propertyId} onOpen={() => setOpen(card.href)} />)}</div>
    </Card>
    <ReportPopup href={open} card={cards.find((card) => page(card.href) === page(open))} range={range} propertyId={propertyId} onClose={() => setOpen(null)} />
  </div>;
}
