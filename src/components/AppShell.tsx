import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogOut as LogoutIcon, Menu, Monitor, Moon, PanelLeft, Search, Sun } from 'lucide-react';
import { BrandMark, BrandWordmark } from './Brand';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { initials } from '../lib/format';
import { PLATFORM_MENU, TENANT_MENU } from './menu';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, can } = useAuth();
  const { theme, cycle, label } = useTheme();
  const [mini, setMini] = useState(() => { try { return localStorage.getItem('pos-mini') === '1'; } catch { return false; } });
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { try { localStorage.setItem('pos-mini', mini ? '1' : ''); } catch { /* */ } }, [mini]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName)) {
        e.preventDefault(); document.getElementById('gq')?.focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  if (!user) return null;
  const platform = user.scope === 'PLATFORM';
  const groups = (platform ? PLATFORM_MENU : TENANT_MENU)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.anyOf.some((p) => can(p))) }))
    .filter((g) => g.items.length);
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  const roleLabel = platform ? 'TIP Super Admin' : user.permissions.includes('user.manage') ? 'Tenant Administrator' : user.permissions.includes('payment.verify') ? 'Finance' : user.permissions.includes('checkin.process') ? 'Receptionist' : 'Staf';

  return (
    <div className={`app${mini ? ' mini' : ''}`}>
      <aside className={`side${open ? ' open' : ''}`}>
        <div className="brand"><BrandMark /><span><BrandWordmark /></span></div>
        <div className="org">
          <span className="av">{platform ? 'TIP' : initials(user.company?.name ?? '')}</span>
          <div><b>{platform ? 'TIP Platform' : user.company?.name}</b>{platform ? 'Super Admin console' : `Kode ${user.company?.code}`}</div>
        </div>
        <nav className="nav" aria-label="Menu utama">
          {groups.map((g) => (
            <div key={g.label} style={{ display: 'contents' }}>
              <small>{g.label}</small>
              {g.items.map((i) => (
                <Link key={i.path} href={i.path} title={i.label} aria-current={pathname === i.path ? 'page' : undefined} className={pathname === i.path || (i.path !== '/platform' && pathname.startsWith(i.path + '/')) ? 'on' : ''}>
                  <i.icon size={18} className="ic" aria-hidden /><span>{i.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sfoot">
          <button className="btn" onClick={() => setMini((m) => !m)}><PanelLeft size={18} className="ic" /><span>{mini ? 'Lebarkan' : 'Ciutkan'} sidebar</span></button>
        </div>
      </aside>
      <div className="wrap">
        <header className="top">
          <button className="ib burger" onClick={() => setOpen((o) => !o)} aria-label="Menu"><Menu size={20} /></button>
          <form className="q" role="search" onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get('q')?.toString().trim();
            if (q) router.push(platform ? `/platform/perusahaan?q=${encodeURIComponent(q)}` : `/unit?q=${encodeURIComponent(q)}`);
          }}>
            <Search size={16} className="ic" />
            <input id="gq" name="q" placeholder={platform ? 'Cari perusahaan…' : 'Cari nomor unit…'} aria-label="Cari" />
            <kbd>/</kbd>
          </form>
          <span style={{ flex: 1 }} />
          <button className="ib" onClick={cycle} aria-label={label} title={`${label} — klik untuk ganti`}><ThemeIcon size={19} /></button>
          <div className="me"><i>{initials(user.name)}</i><div><b>{user.name}</b><br /><span>{roleLabel}</span></div></div>
          <button className="ib" onClick={() => logout().then(() => router.replace('/login'))} aria-label="Keluar" title="Keluar"><LogoutIcon size={19} /></button>
        </header>
        <main id="main"><div className="pg in" key={pathname}>{children}</div></main>
      </div>
    </div>
  );
}
