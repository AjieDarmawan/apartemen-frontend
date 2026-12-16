'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { get, patch, post } from '../../lib/api';
import { Card, Chip, ErrorState, Loading, Modal, PageHeader } from '../../components/ui';

import { Form, Text, useWrite } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';

interface U { id: string; name: string; email: string; isActive: boolean; lastLoginAt: string | null; roles: { key: string; name: string }[] }
interface R { id: string; key: string; name: string; userCount: number; permissions: string[] }

export function UsersPage() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<U>();
  const create = useWrite((form: FormData) => post('/users', {
    email: Text(form, 'email'), name: Text(form, 'name'), roleKey: Text(form, 'role'), password: String(form.get('password') ?? ''),
  }), () => setOpen(false));
  const change = useWrite((account: U) => patch(`/users/${account.id}`, { isActive: !account.isActive }), () => setTarget(undefined));
  const users = useQuery({ queryKey: ['users'], queryFn: () => get<U[]>('/users').then((r) => r.data) });
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => get<R[]>('/users/roles').then((r) => r.data) });
  const perms = [...new Set(roles.data?.flatMap((r) => r.permissions) ?? [])].sort();
  return (
    <>
      <PageHeader title="User & role" actions={<button className="btn p" onClick={() => { create.reset(); setOpen(true); }}>Tambah pengguna</button>} />
      <div className="grid g2">
        <Card title={`Pengguna (${users.data?.length ?? '…'})`}>
          {users.isLoading && <Loading />}{users.error && <ErrorState error={users.error} />}
          {users.data && <div className="scroll"><table className="stack"><thead><tr><th>Nama</th><th>Role</th><th>Login terakhir</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
            {users.data.map((u) => <tr key={u.id}><td><b>{u.name}</b><div className="sub">{u.email}</div></td><td>{u.roles.map((r) => r.name).join(', ') || '—'}</td>
              <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
              <td><Chip color={u.isActive ? '--grn' : '--gry'}>{u.isActive ? 'Aktif' : 'Nonaktif'}</Chip></td><td>{user?.id !== u.id && <button className="btn s" onClick={() => { change.reset(); setTarget(u); }}>{u.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>}</td></tr>)}
          </tbody></table></div>}
        </Card>
        <Card title="Hak akses per role">
          {roles.isLoading && <Loading />}{roles.error && <ErrorState error={roles.error} />}
          {roles.data && <div className="scroll"><table className="perm"><thead><tr><th>Permission</th>{roles.data.map((r) => <th key={r.id} title={r.name}>{r.name.split(' ')[0]}</th>)}</tr></thead><tbody>
            {perms.map((p) => <tr key={p}><td>{p}</td>{(roles.data ?? []).map((r) => <td key={r.id}>{r.permissions.includes(p) ? <span className="yes"><Check size={16} aria-label="ya" /></span> : <span className="nope">—</span>}</td>)}</tr>)}
          </tbody></table></div>}
        </Card>
      </div>
      <Modal open={open} title="Tambah pengguna" onClose={() => setOpen(false)}>
        <Form error={create.error} pending={create.isPending} onSubmit={(form) => create.mutate(form)} action="Buat pengguna">
          <label>Nama<input name="name" minLength={2} maxLength={120} required /></label>
          <label>Email<input type="email" name="email" maxLength={160} required /></label>
          <label>Role<select name="role" required><option value="">Pilih role</option>{roles.data?.map((role) => <option key={role.id} value={role.key}>{role.name}</option>)}</select></label>
          <label>Password awal<input type="password" name="password" minLength={10} maxLength={120} autoComplete="new-password" required /></label>
        </Form>
      </Modal>
      <Modal open={!!target} title={target?.name} onClose={() => setTarget(undefined)}>
        {target && <Form error={change.error} pending={change.isPending} onSubmit={() => change.mutate(target)} action={target.isActive ? 'Nonaktifkan pengguna' : 'Aktifkan pengguna'}>
          <p>{target.email}</p>
        </Form>}
      </Modal>
    </>
  );
}
