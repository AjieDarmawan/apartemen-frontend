import { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
<<<<<<< HEAD
import { Bell, LogOut as LogoutIcon, Menu, Moon, PanelLeft, Search, Sun, Building2, X } from 'lucide-react';
=======
import { LogOut as LogoutIcon, Menu, Moon, PanelLeft, Search, Sun, X } from 'lucide-react';
import { BrandMark, BrandWordmark } from './Brand';
>>>>>>> 1034ef2f53e11e12decb988a3313b69ee9664c7c
import { useAuth } from '../lib/auth';
import { applyTheme, NEXT_THEME, THEME_LABEL } from '../lib/theme';
import { initials } from '../lib/format';
import { PLATFORM_MENU, TENANT_MENU, TENANT_SETTINGS } from './menu';
import { useToast } from './ui';
import type { Appearance } from '../lib/api';
import { ProfileAvatar, ProfilePhoto } from '../features/settings/ProfilePhoto';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, can, saveAppearance, appearanceSaving } = useAuth();
  const toast = useToast();
  const theme = user?.appearance.theme ?? 'light';
  const accent = user?.appearance.accent;
  const mini = user?.appearance.sidebar === 'compact';
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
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
  const groups = (platform ? PLATFORM_MENU : TENANT_MENU)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.anyOf.some((p) => can(p))) }))
    .filter((g) => g.items.length);
  groups.push({ label: 'Akun', items: [{ ...TENANT_SETTINGS, path: platform ? '/platform/pengaturan' : TENANT_SETTINGS.path }] });
  const ThemeIcon = theme === 'light' ? Sun : Moon;
  const roleLabel = platform ? 'TIP Super Admin' : user.permissions.includes('user.manage') ? 'Admin properti' : user.permissions.includes('payment.verify') ? 'Finance' : user.permissions.includes('checkin.process') ? 'Resepsionis' : can('report.financial') ? 'Pemilik' : can('property.manage') ? 'Manajer properti' : 'Staf';

  return (
    <div className={`app${mini ? ' mini' : ''}`}>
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
            <div key={g.label} style={{ display: 'contents' }}>
              <small>{g.label}</small>
              {g.items.map((i) => {
                const active = pathname === i.path || (i.path !== '/platform' && pathname.startsWith(i.path + '/'));
                return <Link key={i.path} href={i.path} onClick={() => setOpen(false)} title={i.label} aria-label={i.label} aria-current={active ? 'page' : undefined} className={active ? 'on' : ''}>
                  <i.icon size={17} className="ic" aria-hidden /><span>{i.label}</span>
                </Link>;
              })}
            </div>
          ))}
        </nav>
        <div className="sfoot">
          <button className="btn" disabled={appearanceSaving} aria-label={mini ? 'Lebarkan sidebar' : 'Ciutkan sidebar'} title={mini ? 'Lebarkan sidebar' : 'Ciutkan sidebar'} onClick={() => updateAppearance({ sidebar: mini ? 'expanded' : 'compact' })}><PanelLeft size={18} className="ic" /><span>{mini ? 'Lebarkan' : 'Ciutkan'} sidebar</span></button>
        </div>
      </aside>
      <div className="wrap">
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
          {!platform && can('dashboard.view') && (
            <Link className="ib" href="/notifikasi" title="Notifikasi" aria-label="Notifikasi"
              aria-current={pathname === '/notifikasi' ? 'page' : undefined}>
              <Bell size={19} aria-hidden />
            </Link>
          )}
          <button className="ib" disabled={appearanceSaving} onClick={() => updateAppearance({ theme: NEXT_THEME[theme] })} aria-label={`Tema: ${THEME_LABEL[theme]}. Ganti tema`} title={THEME_LABEL[theme]}><ThemeIcon size={19} /></button>
          <button className="me profile-trigger" type="button" aria-label="Ubah foto profil" onClick={() => setProfileOpen(true)}>
            <ProfileAvatar name={user.name} photo={user.appearance.photo} /><div><b>{user.name}</b><br /><span>{roleLabel}</span></div>
          </button>
          <button className="ib" onClick={() => logout().then(() => router.replace('/login'))} aria-label="Keluar" title="Keluar"><LogoutIcon size={19} /></button>
        </header>
        <main id="main"><div className="pg in" key={pathname}>{children}</div></main>
      </div>
      <ProfilePhoto open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
