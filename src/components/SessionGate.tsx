'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AppShell } from './AppShell';
import { Loading } from './ui';
import { useAuth } from '@/lib/auth';

export function SessionGate({ scope, permissions, children }: { scope?: 'TENANT' | 'PLATFORM'; permissions?: string[]; children?: ReactNode }) {
  const { user, ready, can } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(scope ? `/login?from=${encodeURIComponent(pathname + window.location.search)}` : '/login'); // query ikut, mis. kode QR patroli
    else if (scope !== user.scope) router.replace(user.scope === 'PLATFORM' ? '/platform' : '/dasbor');
  }, [ready, user, scope, pathname, router]);

  if (!ready || !user || !scope || user.scope !== scope) return <Loading label="Memuat sesi…" />;
  return <AppShell>{!permissions || permissions.some((permission) => can(permission)) ? children : (
    <div className="empty pt-20" role="alert"><h2>Tidak ada akses</h2><p>Akun Anda tidak memiliki izin untuk membuka halaman ini.</p></div>
  )}</AppShell>;
}
