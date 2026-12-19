import { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Bell, ChevronRight, CircleHelp, LogOut as LogoutIcon, Menu, Moon, PanelLeft, Search, Sun, X } from 'lucide-react';
import { BrandMark, BrandWordmark } from './Brand';
import { useAuth } from '../lib/auth';
import { applyTheme, NEXT_THEME, THEME_LABEL } from '../lib/theme';
import { initials } from '../lib/format';
import { allItems, PLATFORM_MENU, TENANT_MENU, visibleMenu, type MenuEntry } from './menu';
import { useToast } from './ui';
import type { Appearance } from '../lib/api';
import { useIsFetching, useIsMutating, useQuery } from '@tanstack/react-query';
import { get } from '../lib/api';
import { GuidePanel, useGuide } from '../features/guide/GuidePanel';
import { introKey } from '../features/guide/intros';
import { PageIntro } from '../features/guide/PageIntro';
import { ProfileAvatar, ProfilePhoto } from '../features/settings/ProfilePhoto';
import { NotificationPopups } from './NotificationPopups';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, can, saveAppearance, appearanceSaving } = useAuth();
  const toast = useToast();
  const theme = user?.appearance.theme ?? 'light';
  const accent = user?.appearance.accent;
  const mini = user?.appearance.sidebar === 'compact';
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const pathname = usePathname();
  const tab = useSearchParams().get('tab');
  const router = useRouter();
  const guide = useGuide(pathname);
  const intro = guide.available ? introKey(pathname, tab) : undefined;
  const canSearch = user?.scope === 'PLATFORM' ? can('platform.company.manage') : can('unit.view');

  useLayoutEffect(() => { applyTheme(theme, accent); }, [theme, accent]);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        document.getElementById('menu-toggle')?.focus();
      }
      if (canSearch && e.key === '/' && !open && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName)) {
        e.preventDefault();
        document.getElementById('gq')?.focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [canSearch, open]);

  function updateAppearance(values: Partial<Appearance>) {
    saveAppearance(values).catch((error) => toast(error instanceof Error ? error.message : 'Tampilan gagal disimpan', true));
  }
  if (!user) return null;
  const platform = user.scope === 'PLATFORM';
  const groups = visibleMenu(platform ? PLATFORM_MENU : TENANT_MENU, can);
  // Tautan paling spesifik yang cocok dengan halaman ini (mis. /booking/baru, bukan /booking; /parkir?tab=area, bukan /parkir).
  const paths = allItems(groups).map((item) => item.path);
  const activePath = paths.find((path) => tab && path === `${pathname}?tab=${tab}`) ?? paths
    .filter((path) => pathname === path || (path !== '/platform' && pathname.startsWith(path + '/')))
    .sort((first, second) => second.length - first.length)[0];
  const ThemeIcon = theme === 'light' ? Sun : Moon;
  const roleLabel = user.roles?.length ? user.roles.join(', ') : platform ? 'TIP Super Admin' : user.permissions.includes('user.manage') ? 'Tenant Administrator' : user.permissions.includes('payment.verify') ? 'Finance' : user.permissions.includes('checkin.process') ? 'Receptionist' : 'Staf';

  return (
    <div className={`app${mini ? ' mini' : ''}`}>
      <BusyBar />
      {open && <div className="nav-overlay" onClick={() => setOpen(false)} aria-hidden />}
      <aside id="app-navigation" className={`side${open ? ' open' : ''}`}>
        <div className="brand"><BrandMark /><span><BrandWordmark /></span>
          <button className="ib burger" onClick={() => { setOpen(false); document.getElementById('menu-toggle')?.focus(); }} aria-label="Tutup menu"><X size={19} /></button>
        </div>
        <div className="org">
          <span className="av">{platform ? 'TIP' : initials(user.company?.name ?? '')}</span>
          <div><b>{platform ? 'TIP Platform' : user.company?.name}</b>{platform ? 'Super Admin console' : `Kode ${user.company?.code}`}</div>
        </div>
        <nav className="nav" aria-label="Menu utama">
          {groups.map((g) => (
            <div key={g.label || 'top'} style={{ display: 'contents' }}>
              {g.label && <small>{g.label}</small>}
              {g.items.map((entry) => <NavEntry key={entry.label} entry={entry} activePath={activePath} mini={mini} onNavigate={() => setOpen(false)} />)}
            </div>
          ))}
        </nav>
        <div className="sfoot">
          <button className="btn" disabled={appearanceSaving} aria-label={mini ? 'Lebarkan sidebar' : 'Ciutkan sidebar'} title={mini ? 'Lebarkan sidebar' : 'Ciutkan sidebar'} onClick={() => updateAppearance({ sidebar: mini ? 'expanded' : 'compact' })}><PanelLeft size={18} className="ic" /><span>{mini ? 'Lebarkan' : 'Ciutkan'} sidebar</span></button>
        </div>
      </aside>
      <div className={`wrap${guide.open ? ' guided' : ''}`}>
        <header className="top">
          <button id="menu-toggle" className="ib burger" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-controls="app-navigation" aria-expanded={open}><Menu size={20} /></button>
          {canSearch && <form className="q" role="search" onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get('q')?.toString().trim();
            if (q) router.push(platform ? `/platform/perusahaan?q=${encodeURIComponent(q)}` : `/unit?q=${encodeURIComponent(q)}`);
          }}>
            <Search size={16} className="ic" />
            <input id="gq" name="q" placeholder={platform ? 'Cari perusahaan…' : 'Cari nomor unit…'} aria-label="Cari" />
            <kbd>/</kbd>
          </form>}
          <span style={{ flex: 1 }} />
          {guide.available && <button id="guide-toggle" type="button" className={`btn s guide-toggle${guide.open ? ' on' : ''}`} aria-label="Panduan halaman ini" aria-expanded={guide.open} aria-controls="guide-panel"
            onClick={() => guide.change(!guide.open)}><CircleHelp size={17} aria-hidden /><span>Panduan</span></button>}
          {!platform && can('dashboard.view') && <NotificationBell active={pathname === '/notifikasi'} />}
          <button className="ib" disabled={appearanceSaving} onClick={() => updateAppearance({ theme: NEXT_THEME[theme] })} aria-label={`Tema: ${THEME_LABEL[theme]}. Ganti tema`} title={THEME_LABEL[theme]}><ThemeIcon size={19} /></button>
          <button className="me profile-trigger" type="button" aria-label="Ubah foto profil" onClick={() => setProfileOpen(true)}>
            <ProfileAvatar name={user.name} photo={user.appearance.photo} /><div><b>{user.name}</b><br /><span>{roleLabel}</span></div>
          </button>
          <button className="ib" onClick={() => logout().then(() => router.replace('/login'))} aria-label="Keluar" title="Keluar"><LogoutIcon size={19} /></button>
        </header>
        <main id="main"><div className="pg in" key={pathname}>
          {intro && <PageIntro key={intro} introKey={intro} userId={user.id} name={user.name.split(' ')[0] ?? ''} onGuide={guide.open ? undefined : () => guide.change(true)} />}
          {children}
        </div></main>
        {guide.open && <GuidePanel pathname={pathname} focus={guide.toggled.current} onClose={() => { guide.change(false); document.getElementById('guide-toggle')?.focus(); }} />}
      </div>
      <ProfilePhoto open={profileOpen} onClose={() => setProfileOpen(false)} />
      {!platform && can('dashboard.view') && <NotificationPopups />}
    </div>
  );
}

/** Garis tipis di tepi atas selama data dimuat atau disimpan. Muncul setelah 0,3 detik, jadi yang cepat tidak berkedip. */
function BusyBar() {
  const busy = useIsFetching() + useIsMutating() > 0;
  return busy ? <div className="busy-bar" aria-hidden /> : null;
}

/** Lonceng notifikasi di header; angka = pesan belum dibaca, diperbarui tiap menit. */
function NotificationBell({ active }: { active: boolean }) {
  const unread = useQuery({
    queryKey: ['resource', '/notifications?status=UNREAD&pageSize=1'],
    queryFn: () => get<unknown[]>('/notifications?status=UNREAD&pageSize=1'),
    refetchInterval: 60_000,
  });
  const count = Number(unread.data?.meta?.total ?? 0);
  const label = count ? `Notifikasi, ${count} belum dibaca` : 'Notifikasi';
  return <Link href="/notifikasi" className={`ib bell${active ? ' on' : ''}`} aria-label={label} title={label} aria-current={active ? 'page' : undefined}>
    <Bell size={19} />{count > 0 && <span className="bell-count">{count > 99 ? '99+' : count}</span>}
  </Link>;
}

function NavLink({ path, label, glyph: Glyph, active, onNavigate, sub }: { path: string; label: string; glyph?: MenuEntry['glyph']; active: boolean; onNavigate: () => void; sub?: boolean }) {
  return <Link href={path} onClick={onNavigate} title={label} aria-label={label} aria-current={active ? 'page' : undefined} className={`${active ? 'on' : ''}${sub ? ' sub-link' : ''}`}>
    {Glyph && <Glyph size={18} strokeWidth={1.9} className="ic" aria-hidden />}<span>{label}</span>
  </Link>;
}

/** Menu utama: tautan langsung, atau induk yang dibuka-tutup. Di sidebar ringkas, induk tampil sebagai satu ikon menuju submenu yang aktif atau yang pertama. */
function NavEntry({ entry, activePath, mini, onNavigate }: { entry: MenuEntry; activePath?: string; mini: boolean; onNavigate: () => void }) {
  const holdsActive = !!entry.children?.some((child) => child.path === activePath);
  const [expanded, setExpanded] = useState(holdsActive);
  useEffect(() => { if (holdsActive) setExpanded(true); }, [holdsActive]);
  if (!entry.children) return <NavLink path={entry.path!} label={entry.label} glyph={entry.glyph} active={entry.path === activePath} onNavigate={onNavigate} />;
  if (mini) return <NavLink path={holdsActive ? activePath! : entry.children[0]!.path} label={entry.label} glyph={entry.glyph} active={holdsActive} onNavigate={onNavigate} />;
  const id = `nav-${entry.label.replace(/\W+/g, '-').toLowerCase()}`;
  const Glyph = entry.glyph;
  return <>
    <button type="button" className={`nav-parent${holdsActive ? ' holds' : ''}`} aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
      <Glyph size={18} strokeWidth={1.9} className="ic" aria-hidden /><span>{entry.label}</span><ChevronRight size={15} className="chev" aria-hidden />
    </button>
    {expanded && <div id={id} className="nav-sub">
      {entry.children.map((child) => <NavLink key={child.path} path={child.path} label={child.label} active={child.path === activePath} onNavigate={onNavigate} sub />)}
    </div>}
  </>;
}
