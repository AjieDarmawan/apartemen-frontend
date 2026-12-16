'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import {
  ArrowDownRight, ArrowUpRight, BedDouble, Car, ClipboardList, Cctv, ConciergeBell, DoorOpen, Footprints, HandCoins, LogIn, LogOut,
  Plus, ShieldAlert, ShieldCheck, TrendingUp, Users, Wallet, Wrench, type LucideIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Card, ErrorState, Loading } from '@/components/ui';
import { get } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, longDate, rp, rpShort, UNIT_STATUS } from '@/lib/format';
import { COMPLAINT_CATEGORIES } from '@/features/frontoffice/labels';
import { when } from '@/features/security/labels';
import { MAINTENANCE_CATEGORIES } from '@/features/operations/labels';
import { VerticalBarChart } from './VerticalBarChart';

interface Operations {
  today: string; total: number; counts: Record<string, number>;
  schedule: { date: string; checkIns: number; checkOuts: number }[]; expiringLeases: number;
}
interface Leader { id: string; name: string; roles: string; score: number; detail: Record<string, number | null> }
interface Overview {
  today: string;
  residents?: { households: number; people: number; ownedUnits: number };
  finance?: {
    months: { month: string; inflow: number; outflow: number }[]; income: number; lastIncome: number; expenses: number;
    incomeByCategory: { category: string; amount: number }[];
    rentalOutstanding: number; rentalOverdue: number; duesOutstanding: number; duesOverdue: number; duesOwners: number;
  };
  frontOffice?: {
    visitorsToday: number; visitorsInside: number; parcelsWaiting: number; visitorsWeek: { date: string; count: number }[];
    complaints: { open: number; inProgress: number; overdue: number; byCategory: { category: string; count: number }[] };
  };
  security?: { patrolWeek?: { far: number; slotsDone: number; slotsMissed: number; rounds: number; safe: number; issues: number; missed: number; findings: { id: string; createdAt: string; checkpointName: string; reason: string | null; guard: string | null; incidentCode: string | null }[] }; incidentsOpen: number; emergencies: number; incidents30: number; patrolsToday: number; checkpoints: number; camerasProblem: number; camerasTotal: number; parkingInside: number; parkingCapacity: number };
  maintenance?: { open: number; urgent: number; overdue: number; mine: number; byCategory: { category: string; count: number }[] };
  assets?: { count: number; problem: number; warrantySoon: number };
  staff?: { frontOffice: Leader[]; technicians: Leader[]; security: Leader[] };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const monthLabel = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] ?? month;
const pct = (part: number, whole: number) => (whole ? Math.round(part / whole * 100) : 0);
/** "3 check-in · 2 tamu": hanya angka yang lebih dari nol. */
const parts = (items: [number | null | undefined, string][], extra = '') => [...items.filter(([value]) => value).map(([value, label]) => `${value} ${label}`), extra].filter(Boolean).join(' · ') || 'Aktivitas lain di log';
const tone = (color: string) => ({ ['--k' as string]: `var(${color})` }) as CSSProperties;

function greeting() {
  const hour = new Date().getHours();
  return hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
}

/** Kartu angka utama dengan ikon, angka besar, dan keterangan/tren di bawahnya. */
function Stat({ label, value, sub, icon: Icon, color = '--pri', href, trend }: { label: string; value: ReactNode; sub?: ReactNode; icon: LucideIcon; color?: string; href?: string; trend?: number | null }) {
  const body = <>
    <div className="stat-top"><span className="stat-icon"><Icon size={19} aria-hidden /></span><span className="stat-label">{label}</span></div>
    <b className="stat-value">{value}</b>
    <div className="stat-sub">
      {trend !== undefined && trend !== null && <span className={`trend ${trend >= 0 ? 'up' : 'down'}`}>{trend >= 0 ? <ArrowUpRight size={14} aria-hidden /> : <ArrowDownRight size={14} aria-hidden />}{Math.abs(trend)}%</span>}
      {sub}
    </div>
  </>;
  return href ? <Link href={href} className="stat" style={tone(color)}>{body}</Link> : <div className="stat" style={tone(color)}>{body}</div>;
}

/** Baris angka kecil di dalam kartu modul. */
function Metric({ label, value, color, href }: { label: string; value: ReactNode; color?: string; href?: string }) {
  const content = <><span>{label}</span><b style={color ? { color: `var(${color})` } : undefined}>{value}</b></>;
  return href ? <Link href={href} className="metric">{content}</Link> : <div className="metric">{content}</div>;
}

function Meter({ label, value, max, color = '--pri', note }: { label: string; value: number; max: number; color?: string; note?: string }) {
  const percent = pct(value, max);
  return <div className="meter">
    <div className="meter-head"><span>{label}</span><b>{note ?? `${percent}%`}</b></div>
    <div className="meter-track" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.min(100, percent)}%`, background: `var(${color})` }} />
    </div>
  </div>;
}

/** Daftar kategori dengan batang horizontal (komplain, tiket). */
function Breakdown({ rows, labels, empty }: { rows: { category: string; count: number }[]; labels: Record<string, string>; empty: string }) {
  if (!rows.length) return <p className="note">{empty}</p>;
  const top = Math.max(...rows.map((row) => row.count));
  return <ul className="breakdown">{rows.slice(0, 5).map((row) => <li key={row.category}>
    <span>{labels[row.category] ?? row.category}</span><b>{row.count}</b>
    <i style={{ width: `${pct(row.count, top)}%` }} />
  </li>)}</ul>;
}

/** Hasil pindai titik patroli 7 hari: aman, bermasalah, terlewat, dan temuan terakhir. */
function PatrolWeek({ patrol, href }: { patrol: NonNullable<NonNullable<Overview['security']>['patrolWeek']>; href: string }) {
  const rows = [{ label: 'Aman', color: '--grn', count: patrol.safe }, { label: 'Ada masalah', color: '--red', count: patrol.issues }, { label: 'Terlewat', color: '--gry', count: patrol.missed }];
  return <>
    <h3 className="sub-h">Hasil patroli 7 hari <Link href={href}>Lihat laporan</Link></h3>
    {(patrol.slotsDone + patrol.slotsMissed > 0 || patrol.far > 0) && <div className="metrics">
      {patrol.slotsDone + patrol.slotsMissed > 0 && <Metric label="Jadwal terlaksana" value={`${patrol.slotsDone} / ${patrol.slotsDone + patrol.slotsMissed}`} color={patrol.slotsMissed ? '--red' : '--grn'} href="/patroli?tab=jadwal" />}
      <Metric label="Dipindai jauh dari titik" value={patrol.far} color={patrol.far ? '--amb' : '--grn'} />
    </div>}
    {patrol.safe + patrol.issues + patrol.missed > 0 ? <>
      <div className="stack-bar" aria-hidden>{rows.filter((row) => row.count).map((row) => <i key={row.label} style={{ flex: row.count, background: `var(${row.color})` }} />)}</div>
      <ul className="chart-legend">{rows.map((row) => <li key={row.label}><span className="dot" style={{ background: `var(${row.color})` }} />{row.label} <b>{row.count}</b></li>)}</ul>
      {patrol.findings.length > 0 && <ul className="patrol-findings">{patrol.findings.map((row) => <li key={row.id}><b>{row.checkpointName}</b>: {row.reason}<small>{[when(row.createdAt), row.guard, row.incidentCode ?? 'belum ada laporan kejadian'].filter(Boolean).join(' · ')}</small></li>)}</ul>}
    </> : <p className="note">Belum ada titik yang dipindai dalam 7 hari.</p>}
  </>;
}

function ModuleCard({ title, icon: Icon, color, href, linkLabel, children }: { title: string; icon: LucideIcon; color: string; href?: string; linkLabel?: string; children: ReactNode }) {
  return <Card className="module-card" title={<span className="module-title" style={tone(color)}><span className="stat-icon"><Icon size={17} aria-hidden /></span>{title}</span>}
    actions={href && <Link className="btn s" href={href}>{linkLabel ?? 'Buka'} <ArrowUpRight size={14} aria-hidden /></Link>}>
    {children}
  </Card>;
}

function Leaders({ title, rows, describe, empty }: { title: string; rows: Leader[]; describe: (row: Leader) => string; empty: string }) {
  return <div className="leaders">
    <h3>{title}</h3>
    {rows.length ? <ol>{rows.map((row, index) => <li key={row.id}>
      <span className={`rank r${index + 1}`}>{index + 1}</span>
      <div><b>{row.name}</b><small>{describe(row)}</small></div>
    </li>)}</ol> : <p className="note">{empty}</p>}
  </div>;
}

function RentalSection({ data, canViewUnits }: { data: Operations; canViewUnits: boolean }) {
  const { today, counts, schedule, expiringLeases } = data;
  const movements = schedule.map(({ date, checkIns, checkOuts }) => ({
    label: date === today ? 'Hari ini' : fd(date), highlight: date === today,
    bars: [{ name: 'Check-in', count: checkIns, color: '--pri' }, { name: 'Check-out', count: checkOuts, color: '--gry', striped: true }],
  }));
  const status = Object.entries(UNIT_STATUS).filter(([key]) => key !== 'INACTIVE').map(([key, { label, color }]) => ({ key, label, color, count: counts[key] ?? 0 }));
  const total = status.reduce((sum, row) => sum + row.count, 0);
  return <div className="dash-row dash-2-1">
    <Card title="Jadwal check-in & check-out" subtitle={`${fd(today)} – ${fd(schedule.at(-1)?.date ?? today)}`}
      actions={<div className="bar-legend"><span>Check-in</span><span>Check-out</span></div>}>
      <VerticalBarChart label="Jumlah check-in dan check-out per hari" columns={movements} />
    </Card>
    <Card title="Status unit" subtitle={`${total} unit aktif`} actions={canViewUnits && <Link className="btn s" href="/unit">Papan unit <ArrowUpRight size={14} aria-hidden /></Link>}>
      <div className="stack-bar" aria-hidden>{status.filter((row) => row.count).map((row) => <i key={row.key} style={{ flex: row.count, background: `var(${row.color})` }} />)}</div>
      <ul className="legend-list">{status.map((row) => <li key={row.key}><span className="dot" style={{ background: `var(${row.color})` }} />{row.label}<b>{row.count}</b></li>)}</ul>
      {expiringLeases > 0 && <p className="dash-hint">{expiringLeases} sewa berakhir dalam 7 hari</p>}
    </Card>
  </div>;
}

function FinanceSection({ finance }: { finance: NonNullable<Overview['finance']> }) {
  const columns = finance.months.map((row, index) => ({
    label: monthLabel(row.month), highlight: index === finance.months.length - 1,
    bars: [{ name: 'Masuk', count: row.inflow, color: '--pri' }, { name: 'Keluar', count: row.outflow, color: '--amb', striped: true }],
  }));
  const total = finance.incomeByCategory.reduce((sum, row) => sum + row.amount, 0);
  return <div className="dash-row dash-2-1">
    <Card title="Arus kas 6 bulan" subtitle="Semua uang masuk dan keluar yang tercatat" actions={<div className="bar-legend money"><span>Masuk</span><span>Keluar</span></div>}>
      <VerticalBarChart label="Uang masuk dan keluar per bulan" columns={columns} format={rpShort} wideAxis />
    </Card>
    <Card title="Sumber pendapatan" subtitle="Bulan ini" actions={<Link className="btn s" href="/laporan/keuangan-gedung">Arus kas <ArrowUpRight size={14} aria-hidden /></Link>}>
      {finance.incomeByCategory.length ? <ul className="breakdown money">{finance.incomeByCategory.slice(0, 6).map((row) => <li key={row.category}>
        <span>{row.category}</span><b>{rpShort(row.amount)}</b><i style={{ width: `${pct(row.amount, total)}%` }} />
      </li>)}</ul> : <p className="note">Belum ada uang masuk bulan ini.</p>}
      <div className="metrics mt-4">
        <Metric label="Piutang sewa" value={rp(finance.rentalOutstanding)} href="/laporan/keuangan" />
        <Metric label="Tunggakan IPL & utilitas" value={rp(finance.duesOverdue)} color={finance.duesOverdue ? '--red' : undefined} href="/laporan/keuangan-gedung" />
      </div>
    </Card>
  </div>;
}

export function DashboardPage() {
  const { user, can } = useAuth();
  const rental = can('unit.view');
  const operations = useQuery({
    queryKey: ['dashboard', 'operations'], enabled: rental,
    queryFn: async () => (await get<Operations>('/dashboard/operations')).data, refetchInterval: 60_000,
  });
  const overview = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: async () => (await get<Overview>('/dashboard/overview')).data, refetchInterval: 60_000,
  });
  const data = overview.data;
  const ops = operations.data;
  const today = data?.today ?? ops?.today;

  const occupied = ops?.counts.OCCUPIED ?? 0;
  const active = ops ? ops.total - (ops.counts.INACTIVE ?? 0) : 0;
  const finance = data?.finance;
  const growth = finance && finance.lastIncome ? Math.round((finance.income - finance.lastIncome) / finance.lastIncome * 100) : null;
  const quick = [
    can('booking.create') && { href: '/booking/baru', label: 'Booking baru' },
    can('visitor.manage') && { href: '/tamu', label: 'Registrasi tamu' },
    can('complaint.manage') && { href: '/komplain', label: 'Catat komplain' },
    can('maintenance.create') && { href: '/maintenance', label: 'Tiket maintenance' },
  ].filter(Boolean) as { href: string; label: string }[];

  const fo = data?.frontOffice;
  const sec = data?.security;
  const mt = data?.maintenance;
  const staff = data?.staff;

  return <div className="dashboard">
    <div className="dash-hero">
      <div>
        <p className="dash-eyebrow">{[user?.company?.name, today && longDate(today)].filter(Boolean).join(' · ')}</p>
        <h1>{greeting()}, {user?.name.split(' ')[0]}</h1>
        <p className="dash-lead">Ringkasan gedung hari ini: hunian, keuangan, layanan penghuni, keamanan, dan pekerjaan teknis.</p>
      </div>
      {quick.length > 0 && <div className="row">{quick.map((item, index) => <Link key={item.href} href={item.href} className={`btn${index === 0 ? ' p' : ''}`}>{index === 0 && <Plus size={17} aria-hidden />}{item.label}</Link>)}</div>}
    </div>

    {(overview.isPending || (rental && operations.isPending)) && <Loading />}
    {overview.error && <ErrorState error={overview.error} retry={() => overview.refetch()} />}

    {(ops || data) && <div className="stats">
      {ops && <Stat label="Okupansi" value={`${pct(occupied, active)}%`} sub={`${occupied} dari ${active} unit terisi`} icon={BedDouble} href="/laporan/unit" />}
      {ops && <Stat label="Unit kosong" value={ops.counts.AVAILABLE ?? 0} sub={`dari ${ops.total} unit · ${ops.counts.MAINTENANCE ?? 0} maintenance`} icon={DoorOpen} color="--blu" href="/unit" />}
      {data?.residents && <Stat label="Penghuni" value={data.residents.people} sub={[`${data.residents.households} unit dihuni`, data.residents.ownedUnits ? `${data.residents.ownedUnits} unit punya pemilik` : ''].filter(Boolean).join(' · ')} icon={Users} color="--vio" href="/penyewa" />}
      {finance && <Stat label="Pendapatan bulan ini" value={rpShort(finance.income)} trend={growth} sub="vs bulan lalu" icon={TrendingUp} color="--grn" href="/laporan/keuangan-gedung" />}
      {finance && <Stat label="Pengeluaran bulan ini" value={rpShort(finance.expenses)} sub={finance.income ? `${pct(finance.expenses, finance.income)}% dari pendapatan` : 'operasional gedung'} icon={Wallet} color="--amb" href="/pengeluaran" />}
      {finance && <Stat label="Tunggakan IPL" value={rpShort(finance.duesOverdue)} sub={finance.duesOwners ? `${finance.duesOwners} pemilik lewat jatuh tempo` : `${rpShort(finance.duesOutstanding)} belum jatuh tempo`} icon={HandCoins} color={finance.duesOverdue ? '--red' : '--gry'} href="/iuran" />}
      {!finance && ops && <Stat label="Check-in hari ini" value={ops.schedule[0]?.checkIns ?? 0} icon={LogIn} href="/check-in" />}
      {!finance && ops && <Stat label="Check-out hari ini" value={ops.schedule[0]?.checkOuts ?? 0} icon={LogOut} color="--gry" href="/check-out" />}
    </div>}

    {finance && <FinanceSection finance={finance} />}
    {ops && <RentalSection data={ops} canViewUnits={rental} />}

    {(fo || sec || mt) && <div className="dash-row dash-3">
      {fo && <ModuleCard title="Front office" icon={ConciergeBell} color="--blu" href="/komplain" linkLabel="Komplain">
        <div className="metrics">
          <Metric label="Tamu hari ini" value={fo.visitorsToday} href="/tamu" />
          <Metric label="Tamu masih di dalam" value={fo.visitorsInside} href="/tamu" />
          <Metric label="Paket belum diambil" value={fo.parcelsWaiting} href="/paket" />
          <Metric label="Komplain baru" value={fo.complaints.open} color={fo.complaints.open ? '--red' : undefined} />
          <Metric label="Sedang ditangani" value={fo.complaints.inProgress} />
          <Metric label="Lewat SLA" value={fo.complaints.overdue} color={fo.complaints.overdue ? '--red' : '--grn'} />
        </div>
        <h3 className="sub-h">Pengunjung 7 hari</h3>
        <div className="spark" aria-label="Jumlah pengunjung per hari">
          {fo.visitorsWeek.map((row) => { const top = Math.max(1, ...fo.visitorsWeek.map((entry) => entry.count)); return <div key={row.date} title={`${fd(row.date)}: ${row.count}`}>
            <i style={{ height: `${Math.max(4, row.count / top * 100)}%` }} /><span>{fd(row.date).split(' ')[0]}</span></div>; })}
        </div>
        <h3 className="sub-h">Komplain 30 hari per kategori</h3>
        <Breakdown rows={fo.complaints.byCategory} labels={COMPLAINT_CATEGORIES} empty="Tidak ada komplain dalam 30 hari." />
      </ModuleCard>}

      {sec && <ModuleCard title="Keamanan & parkir" icon={ShieldCheck} color="--vio" href="/kejadian" linkLabel="Kejadian">
        {sec.emergencies > 0 && <Link href="/kejadian" className="dash-alert"><ShieldAlert size={18} aria-hidden />{sec.emergencies} keadaan darurat belum selesai</Link>}
        <div className="metrics">
          <Metric label="Kejadian terbuka" value={sec.incidentsOpen} color={sec.incidentsOpen ? '--amb' : '--grn'} href="/kejadian" />
          <Metric label="Kejadian 30 hari" value={sec.incidents30} />
          <Metric label="Ronde patroli hari ini" value={sec.patrolsToday} href="/patroli" />
          <Metric label="Kamera bermasalah" value={`${sec.camerasProblem} / ${sec.camerasTotal}`} color={sec.camerasProblem ? '--red' : '--grn'} href="/patroli?tab=cctv" />
        </div>
        <div className="meters">
          <Meter label="Parkir terisi" value={sec.parkingInside} max={sec.parkingCapacity} color={pct(sec.parkingInside, sec.parkingCapacity) >= 90 ? '--red' : '--vio'} note={`${sec.parkingInside} / ${sec.parkingCapacity}`} />
          <Meter label="Kamera normal" value={sec.camerasTotal - sec.camerasProblem} max={sec.camerasTotal} color="--grn" />
        </div>
        {sec.patrolWeek && <PatrolWeek patrol={sec.patrolWeek} href={can('report.operational') ? '/laporan/patroli' : '/patroli'} />}
        <div className="dash-links">
          <Link href="/pos-jaga"><Footprints size={16} aria-hidden />Pos jaga</Link>
          <Link href="/parkir"><Car size={16} aria-hidden />Parkir</Link>
          <Link href="/patroli?tab=cctv"><Cctv size={16} aria-hidden />CCTV</Link>
        </div>
      </ModuleCard>}

      {mt && <ModuleCard title="Maintenance" icon={Wrench} color="--amb" href="/maintenance" linkLabel="Tiket">
        <div className="metrics">
          <Metric label="Tiket terbuka" value={mt.open} href="/maintenance" />
          <Metric label="Prioritas tinggi" value={mt.urgent} color={mt.urgent ? '--red' : undefined} />
          <Metric label="Preventive terlambat" value={mt.overdue} color={mt.overdue ? '--red' : '--grn'} href="/maintenance?tab=jadwal" />
          <Metric label="Ditugaskan ke saya" value={mt.mine} />
        </div>
        <h3 className="sub-h">Tiket terbuka per kategori</h3>
        <Breakdown rows={mt.byCategory} labels={MAINTENANCE_CATEGORIES} empty="Tidak ada tiket terbuka." />
        {data.assets && <>
          <h3 className="sub-h">Aset gedung <Link href="/aset">Lihat aset</Link></h3>
          <div className="metrics">
            <Metric label="Aset aktif" value={data.assets.count} href="/aset" />
            <Metric label="Kurang / rusak" value={data.assets.problem} color={data.assets.problem ? '--red' : '--grn'} />
            <Metric label="Garansi habis 30 hari" value={data.assets.warrantySoon} color={data.assets.warrantySoon ? '--amb' : undefined} />
          </div>
        </>}
      </ModuleCard>}
    </div>}

    {staff && <Card className="dash-staff" title="Kinerja petugas" subtitle="30 hari terakhir"
      actions={<Link className="btn s" href="/laporan/kinerja">Laporan lengkap <ArrowUpRight size={14} aria-hidden /></Link>}>
      <div className="leaders-grid">
        <Leaders title="Front office" rows={staff.frontOffice} empty="Belum ada aktivitas."
          describe={(row) => parts([[row.detail.checkIns, 'check-in'], [row.detail.checkOuts, 'check-out'], [row.detail.visitors, 'tamu'], [row.detail.parcels, 'paket'], [row.detail.payments, 'pembayaran'], [row.detail.complaints, 'komplain selesai']], row.detail.rating ? `★ ${row.detail.rating}` : '')} />
        <Leaders title="Teknisi" rows={staff.technicians} empty="Belum ada tiket yang diselesaikan."
          describe={(row) => [`${row.detail.completed} tiket selesai`, `${row.detail.open} terbuka`, row.detail.hours !== null ? `rata-rata ${row.detail.hours} jam` : ''].filter(Boolean).join(' · ')} />
        <Leaders title="Keamanan" rows={staff.security} empty="Belum ada patroli atau log pos jaga."
          describe={(row) => [`${row.detail.patrols} patroli`, row.detail.coverage !== null ? `${row.detail.coverage}% titik` : '', `${row.detail.gateLogs} log pos jaga`, row.detail.incidents ? `${row.detail.incidents} kejadian` : ''].filter(Boolean).join(' · ')} />
      </div>
    </Card>}

    {data && !ops && !finance && !fo && !sec && !mt && <Card><p className="note"><ClipboardList size={16} className="ic" aria-hidden /> Belum ada ringkasan untuk hak akses Anda.</p></Card>}
  </div>;
}
