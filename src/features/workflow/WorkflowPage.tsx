'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Car, ChartNoAxesCombined, ConciergeBell, Home, LayoutGrid, ListChecks, Moon, Search, ShieldCheck, Smartphone, Sun, UserCog, UserRoundCheck, Users, WalletMinimal, Wrench, type LucideIcon } from 'lucide-react';
import { BrandMark, BrandWordmark } from '@/components/Brand';
import { Icon3D } from '@/components/Icon3D';
import { TENANT_MENU } from '@/components/menu';
import { useTheme } from '@/lib/theme';
import { RentalScene } from '@/features/auth/RentalScene';
import { rich } from '@/features/guide/GuidePanel';
import { FEATURES } from './features';
import { ACTOR_KEYS, ACTORS, FLOWS, PHASES, type Actor, type Flow } from './flows';

const ICONS: Record<Actor, LucideIcon> = {
  admin: UserCog, property_manager: UserRoundCheck, receptionist: ConciergeBell, finance: WalletMinimal,
  maintenance: Wrench, security: ShieldCheck, parking_attendant: Car, owner: ChartNoAxesCombined, resident: Home,
};
/** Warna peran untuk elemen ini dan isinya. */
const tone = (actor: Actor) => ({ '--k': `var(${ACTORS[actor].color})` }) as CSSProperties;
const actorsOf = (flow: Flow) => [...new Set(flow.steps.map((step) => step.actor))];

function Avatar({ actor, size = 28 }: { actor: Actor; size?: number }) {
  const Icon = ICONS[actor];
  return <span className="wf-avatar" style={{ ...tone(actor), width: size, height: size }} title={ACTORS[actor].name}><Icon size={size * 0.56} aria-hidden /></span>;
}
function ActorTag({ actor }: { actor: Actor }) {
  return <span className="wf-tag" style={tone(actor)}><Avatar actor={actor} size={24} />{ACTORS[actor].name}</span>;
}

/** Letak menu di aplikasi, mis. "Booking › Buat booking". Ditulis saja, karena halaman ini dibaca sebelum login. */
const MENU_PLACE = new Map(TENANT_MENU.flatMap((group) => group.items).flatMap((entry) => entry.children
  ? entry.children.map((child): [string, string] => [child.path, child.label === entry.label ? child.label : `${entry.label} › ${child.label}`])
  : entry.path ? [[entry.path, entry.label] as [string, string]] : []));
function MenuPlace({ path }: { path?: string }) {
  const place = path && MENU_PLACE.get(path);
  return place ? <span className="wf-menu"><span className="sr-only">Menu: </span>{place}</span> : null;
}

const LABEL = 136; const COL = 156; const ROW = 88; const BOX = 132; const TALL = 64;

/** Diagram jalur: satu baris per orang, satu kolom per langkah, jadi terlihat kapan pekerjaan berpindah tangan. */
function Lanes({ flow, active, onActive, onPick }: { flow: Flow; active: number | null; onActive: (index: number | null) => void; onPick: (index: number) => void }) {
  const lanes = actorsOf(flow);
  const at = (index: number) => ({ x: index * COL + (COL - BOX) / 2, y: lanes.indexOf(flow.steps[index]!.actor) * ROW + ROW / 2 });
  const width = flow.steps.length * COL;
  const height = lanes.length * ROW;
  return <div className="lanes-scroll"><div className="lanes" style={{ minWidth: LABEL + width, height }}>
    {lanes.map((actor, index) => <div key={actor} className="lane" style={{ ...tone(actor), top: index * ROW, height: ROW }}><Avatar actor={actor} size={32} />{ACTORS[actor].name}</div>)}
    <svg width={width} height={height} style={{ left: LABEL }} aria-hidden>
      <defs><marker id="flow-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 8 4 0 8z" /></marker></defs>
      {flow.steps.slice(1).map((step, index) => {
        const from = at(index); const to = at(index + 1);
        const middle = (from.x + BOX + to.x) / 2;
        return <path key={step.title} className="wf-in" style={{ animationDelay: `${index * 0.14 + 0.1}s` }} d={`M${from.x + BOX} ${from.y}H${middle}V${to.y}H${to.x - 1}`} markerEnd="url(#flow-arrow)" />;
      })}
    </svg>
    <ol>{flow.steps.map((step, index) => <li key={step.title} className="wf-in" style={{ ...tone(step.actor), left: LABEL + at(index).x, top: at(index).y - TALL / 2, width: BOX, height: TALL, animationDelay: `${index * 0.14}s` }}>
      <button type="button" className={`${step.optional ? 'optional' : ''}${active === index ? ' on' : ''}`} onMouseEnter={() => onActive(index)} onMouseLeave={() => onActive(null)} onClick={() => onPick(index)}>
        <b>{index + 1}</b><span><span className="sr-only">{ACTORS[step.actor].name}: </span>{step.title}</span></button>
    </li>)}</ol>
  </div></div>;
}

function FlowDetail({ flow }: { flow: Flow }) {
  const [active, setActive] = useState<number | null>(null);
  const pick = (index: number) => {
    setActive(index);
    const target = document.getElementById(`langkah-${index + 1}`);
    target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    target?.focus({ preventScroll: true });
  };
  return <section className="wf-panel" aria-label={flow.title}>
    <header className="wf-title"><Icon3D name={flow.icon} size={60} /><div><h2>{flow.title}</h2><p>{flow.goal}</p></div></header>
    <Lanes flow={flow} active={active} onActive={setActive} onPick={pick} />
    {flow.steps.some((step) => step.optional) && <p className="wf-note">Kotak bergaris putus-putus hanya dikerjakan bila diperlukan.</p>}
    <ol className="wf-steps" data-count={flow.steps.length}>{flow.steps.map((step, index) => {
      const next = flow.steps[index + 1];
      return <li key={step.title} id={`langkah-${index + 1}`} tabIndex={-1} style={tone(step.actor)} className={active === index ? 'on' : undefined} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)}>
        <div className="wf-step-top"><Icon3D name={step.icon} size={48} /><span className="wf-number">{index + 1}</span></div>
        <h3>{step.title}</h3>
        <div className="wf-who"><ActorTag actor={step.actor} />{step.optional && <small>Bila diperlukan</small>}</div>
        <p>{rich(step.detail)}</p>
        <MenuPlace path={step.path} />
        <footer>{!next ? <b>Selesai</b> : next.actor === step.actor ? 'Lanjut ke langkah berikutnya' : <span style={tone(next.actor)}>{next.optional ? 'Bila perlu, diteruskan ke' : 'Diteruskan ke'} <b>{ACTORS[next.actor].name}</b></span>}{next && <ArrowRight size={15} aria-hidden />}</footer>
      </li>;
    })}</ol>
    <div className="wf-cases"><h3>Kalau terjadi ini</h3>
      <dl>{flow.cases.map(([when, then]) => <div key={when}><dt>{rich(when)}</dt><dd>{rich(then)}</dd></div>)}</dl>
    </div>
  </section>;
}

function ActorDetail({ actor, onFlow }: { actor: Actor; onFlow: (key: string) => void }) {
  const guide = ACTORS[actor];
  const mine = FLOWS.map((flow) => ({ flow, steps: flow.steps.filter((step) => step.actor === actor) })).filter((row) => row.steps.length);
  return <div style={tone(actor)}>
    <section className="wf-panel" aria-label={`Tugas ${guide.name}`}>
      <header className="wf-title"><Avatar actor={actor} size={64} /><div><h2>{guide.name}</h2><p>{guide.summary}</p></div></header>
      <ul className="wf-facts"><li><Smartphone size={16} aria-hidden />{guide.app}</li><li><UserCog size={16} aria-hidden />Role di akun: {guide.role}</li></ul>
      <div className="wf-day">{guide.daily.map(({ when, tasks }) => <section key={when}><h3>{when}</h3>
        <ul>{tasks.map(([text, path]) => <li key={text}><span>{text}</span><MenuPlace path={path} /></li>)}</ul>
      </section>)}</div>
      <div className="wf-cases"><h3>Batas tugasnya</h3><ul>{guide.limits.map((text) => <li key={text}>{text}</li>)}</ul></div>
    </section>
    <h2 className="wf-heading">Alur yang melibatkan {guide.name}</h2>
    <ul className="wf-flows">{mine.map(({ flow, steps }) => <li key={flow.key}><button type="button" onClick={() => onFlow(flow.key)}>
      <Icon3D name={flow.icon} size={40} /><span><b>{flow.title}</b><small>{steps.map((step) => step.title).join(', ')}</small></span><ArrowRight size={17} aria-hidden />
    </button></li>)}</ul>
  </div>;
}

/** Daftar semua fitur dan fungsinya, dikelompokkan seperti di menu. */
function FeatureList() {
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const groups = FEATURES.filter((group) => !only || group.title === only)
    .map((group) => ({ ...group, features: group.features.filter((row) => words.every((word) => `${group.title} ${row.name} ${row.does}`.toLowerCase().includes(word))) }))
    .filter((group) => group.features.length);
  return <>
    <div className="wf-picker wf-search">
      <label><Search size={18} aria-hidden /><span className="sr-only">Cari fitur</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari fitur, misalnya paket atau parkir" /></label>
      <div role="group" aria-label="Kelompok fitur">{['', ...FEATURES.map((group) => group.title)].map((title) => <button key={title} type="button" aria-pressed={only === title} onClick={() => setOnly(title)}>{title || 'Semua'}</button>)}</div>
    </div>
    {groups.map((group) => <section key={group.title} className="wf-panel wf-group" aria-label={group.title}>
      <header><Icon3D name={group.icon} size={44} /><h2>{group.title}</h2><small>{group.features.length} fitur</small></header>
      <ul>{group.features.map((row) => <li key={row.name}><Icon3D name={row.icon} size={34} /><div><h3>{row.name}</h3><p>{row.does}</p></div></li>)}</ul>
    </section>)}
    {!groups.length && <div className="wf-panel wf-none"><p>Tidak ada fitur yang cocok.</p><button type="button" className="btn" onClick={() => { setQuery(''); setOnly(''); }}>Tampilkan semua fitur</button></div>}
  </>;
}

/** Halaman publik: daftar fitur, alur per modul (siapa menyerahkan ke siapa) dan per peran (apa tugas saya). */
export function WorkflowPage() {
  const { theme, cycle, label } = useTheme();
  const ThemeIcon = theme === 'light' ? Sun : Moon;
  const router = useRouter();
  const params = useSearchParams();
  const actor = ACTOR_KEYS.find((key) => key === params.get('peran'));
  const flow = FLOWS.find((row) => row.key === params.get('alur')) ?? FLOWS.find((row) => row.key === 'sewa')!;
  const features = !actor && !params.get('alur');
  const phase = PHASES.find((row) => row.flows.includes(flow))!;
  const go = (query: string) => router.replace(`/alur-kerja?${query}`, { scroll: false });

  return <div className="public"><main id="main">
    <div className="wf-hero"><div className="wf-wrap">
      <header>
        <Link href="/login" className="brand" aria-label="MKASIR Living, ke halaman masuk"><span className="mark-tile"><BrandMark size={34} /></span><BrandWordmark size={20} onDark /></Link>
        <button type="button" className="ib" onClick={cycle} aria-label={`Tema: ${label}. Ganti tema`} title={label}><ThemeIcon size={19} /></button>
        <Link href="/login" className="wf-login">Masuk</Link>
      </header>
      <div className="wf-intro">
        <div><h1>Fitur & alur kerja</h1>
          <p>Kenali fungsi tiap fitur, siapa yang memakainya, dan urutan kerjanya.</p>
          <div className="wf-switch" role="group" aria-label="Tampilan">
            <button type="button" aria-pressed={features} onClick={() => go('')}><ListChecks size={17} aria-hidden />Fitur</button>
            <button type="button" aria-pressed={!features && !actor} onClick={() => go(`alur=${flow.key}`)}><LayoutGrid size={17} aria-hidden />Alur kerja</button>
            <button type="button" aria-pressed={!!actor} onClick={() => go('peran=receptionist')}><Users size={17} aria-hidden />Tugas per peran</button>
          </div>
        </div>
        <RentalScene />
      </div>
    </div></div>
    <div className="wf-wrap wf-body">
      {features ? <FeatureList /> : actor ? <>
        <nav className="wf-picker wf-actors" aria-label="Pilih peran">{ACTOR_KEYS.map((key) => <button key={key} type="button" style={tone(key)} aria-pressed={key === actor} onClick={() => go(`peran=${key}`)}>
          <Avatar actor={key} size={44} />{ACTORS[key].name}</button>)}</nav>
        <ActorDetail key={actor} actor={actor} onFlow={(key) => { go(`alur=${key}`); document.getElementById('main')?.scrollTo({ top: 0 }); }} />
      </> : <>
        <ol className="wf-picker wf-phases" aria-label="Pilih tahap">{PHASES.map((row, index) => <li key={row.title}><button type="button" aria-pressed={row === phase} onClick={() => go(`alur=${row.flows[0]!.key}`)}>
          <Icon3D name={row.icon} size={52} /><span><b><span className="long">{index + 1}. {row.title}</span><span className="short">{row.short}</span></b><small>{row.flows.length} alur</small></span>
        </button></li>)}</ol>
        {phase.flows.length > 1 && <ul className="wf-flows" aria-label={`Alur di tahap ${phase.title}`}>{phase.flows.map((row) => <li key={row.key}><button type="button" aria-pressed={row === flow} onClick={() => go(`alur=${row.key}`)}>
          <Icon3D name={row.icon} size={40} /><span><b>{row.title}</b><span className="wf-crew">{actorsOf(row).map((key) => <Avatar key={key} actor={key} size={24} />)}</span></span>
        </button></li>)}</ul>}
        <FlowDetail key={flow.key} flow={flow} />
      </>}
    </div>
  </main></div>;
}
