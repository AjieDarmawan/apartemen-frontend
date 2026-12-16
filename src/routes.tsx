import type { JSX } from 'react';
import { Navigate, Outlet, createBrowserRouter, useLocation } from 'react-router';
import { useAuth } from './lib/auth';
import { AppShell } from './components/AppShell';
import { allItems, PLATFORM_MENU, TENANT_MENU } from './components/menu';
import { Loading } from './components/ui';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { UnitsPage } from './features/units/UnitsPage';
import { UsersPage } from './features/misc/UsersPage';
import { ComingSoon } from './features/misc/ComingSoon';
import { PlatformDashboard } from './features/platform/PlatformDashboard';
import { CompaniesPage } from './features/platform/CompaniesPage';
import { PlansPage } from './features/platform/PlansPage';
import { AuditPage } from './features/platform/AuditPage';

/** Wajib login dan scope sesuai; selain itu arahkan ke beranda yang benar. */
function Guard({ scope }: { scope: 'PLATFORM' | 'TENANT' }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading label="Memuat sesi…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.scope !== scope) return <Navigate to={user.scope === 'PLATFORM' ? '/platform' : '/dasbor'} replace />;
  return <Outlet />;
}

/** Halaman hanya untuk user dengan salah satu permission; server tetap penentu akhir. */
function RequirePerm({ anyOf, children }: { anyOf: string[]; children: JSX.Element }) {
  const { can } = useAuth();
  if (anyOf.some((p) => can(p))) return children;
  return (
    <div className="empty" role="alert" style={{ paddingTop: 80 }}>
      <h2>Tidak ada akses</h2>
      <p>Akun Anda tidak memiliki izin untuk membuka halaman ini.</p>
    </div>
  );
}

function Home() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading label="Memuat sesi…" />;
  return <Navigate to={!user ? '/login' : user.scope === 'PLATFORM' ? '/platform' : '/dasbor'} replace />;
}

const BUILT: Record<string, JSX.Element> = {
  '/dasbor': <DashboardPage />,
  '/unit': <UnitsPage />,
  '/pengguna': <UsersPage />,
  '/platform': <PlatformDashboard />,
  '/platform/perusahaan': <CompaniesPage />,
  '/platform/paket': <PlansPage />,
  '/platform/usage': <CompaniesPage usageView />,
  '/platform/audit': <AuditPage />,
};
const pageFor = (path: string, label: string, anyOf: string[], milestone?: string) => (
  <RequirePerm anyOf={anyOf}>{BUILT[path] ?? <ComingSoon title={label} milestone={milestone ?? 'M1'} />}</RequirePerm>
);

export const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/login', element: <LoginPage /> },
  {
    element: <Guard scope="TENANT" />,
    children: [{ element: <AppShell />, children: allItems(TENANT_MENU).map((i) => ({ path: i.path, element: pageFor(i.path, i.label, i.anyOf, i.milestone) })) }],
  },
  {
    element: <Guard scope="PLATFORM" />,
    children: [{ element: <AppShell />, children: allItems(PLATFORM_MENU).map((i) => ({ path: i.path, element: pageFor(i.path, i.label, i.anyOf, i.milestone) })) }],
  },
  { path: '*', element: <Home /> },
]);
