import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { get } from '../../lib/api';
import { Card, Chip, ErrorState, Loading, PageHeader } from '../../components/ui';

interface U { id: string; name: string; email: string; isActive: boolean; lastLoginAt: string | null; roles: { key: string; name: string }[] }
interface R { id: string; key: string; name: string; userCount: number; permissions: string[] }

export function UsersPage() {
  const users = useQuery({ queryKey: ['users'], queryFn: () => get<U[]>('/users').then((r) => r.data) });
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => get<R[]>('/users/roles').then((r) => r.data) });
  const perms = [...new Set(roles.data?.flatMap((r) => r.permissions) ?? [])].sort();
  return (
    <>
      <PageHeader title="User & role" subtitle="Role adalah kumpulan permission; menu & aksi mengikuti permission" />
      <div className="grid g2">
        <Card title={`Pengguna (${users.data?.length ?? '…'})`}>
          {users.isLoading && <Loading />}{users.error && <ErrorState error={users.error} />}
          {users.data && <div className="scroll"><table className="stack"><thead><tr><th>Nama</th><th>Role</th><th>Login terakhir</th><th>Status</th></tr></thead><tbody>
            {users.data.map((u) => <tr key={u.id}><td><b>{u.name}</b><div className="sub">{u.email}</div></td><td>{u.roles.map((r) => r.name).join(', ') || '—'}</td>
              <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
              <td><Chip color={u.isActive ? '--grn' : '--gry'}>{u.isActive ? 'Aktif' : 'Nonaktif'}</Chip></td></tr>)}
          </tbody></table></div>}
        </Card>
        <Card title="Hak akses per role">
          {roles.isLoading && <Loading />}{roles.error && <ErrorState error={roles.error} />}
          {roles.data && <div className="scroll"><table className="perm"><thead><tr><th>Permission</th>{roles.data.map((r) => <th key={r.id} title={r.name}>{r.name.split(' ')[0]}</th>)}</tr></thead><tbody>
            {perms.map((p) => <tr key={p}><td>{p}</td>{roles.data.map((r) => <td key={r.id}>{r.permissions.includes(p) ? <span className="yes"><Check size={16} aria-label="ya" /></span> : <span className="nope">—</span>}</td>)}</tr>)}
          </tbody></table></div>}
        </Card>
      </div>
    </>
  );
}
