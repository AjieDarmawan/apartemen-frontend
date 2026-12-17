'use client';

import { useState } from 'react';
import { Check, Copy, Plus } from 'lucide-react';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { PagedTable, RowMenu } from '@/components/PagedTable';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { ApiError, del, patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { initials } from '@/lib/format';

type Account = {
  id: string; name: string; email: string; isActive: boolean; lastLoginAt: string | null; phone: string | null; employeeNo: string | null; supervisorId: string | null;
  roles: { key: string; name: string }[];
};
type Role = { id: string; key: string; name: string; userCount: number; permissions: string[] };
type TempPassword = { email: string; tempPassword: string };

const RESIDENT = 'resident';
const isResident = (row: Account) => row.roles.some((role) => role.key === RESIDENT);
const roleNames = (row: Account) => row.roles.map((role) => role.name).join(', ') || '—';
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

/** Master data pengguna: semua akun yang bisa login, yaitu petugas (web dan HP) dan penghuni (HP). */
export function UsersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const staff = useResource<Account[]>('/users');
  const residents = useResource<Account[]>('/users?type=RESIDENT');
  const roles = useResource<Role[]>('/users/roles');
  const filters = useFilters();
  const [tab, setTab] = useState<'data' | 'akses'>('data');
  const [editing, setEditing] = useState<Account | 'new'>();
  const [resetting, setResetting] = useState<Account>();
  const [removing, setRemoving] = useState<Account>();
  const [temp, setTemp] = useState<TempPassword>();

  const toggle = useWrite((row: Account) => patch(`/users/${row.id}`, { isActive: !row.isActive }), () => { toast('Status pengguna diperbarui'); setRemoving(undefined); });
  const remove = useWrite((row: Account) => del(`/users/${row.id}`), () => { toast('Pengguna dihapus'); setRemoving(undefined); });
  const reset = useWrite((row: Account) => post<TempPassword>(`/users/${row.id}/reset-password`), ({ data }) => { setResetting(undefined); setTemp(data); });

  const accounts = [...(staff.data ?? []), ...(residents.data ?? [])];
  const { q: search, status, kind } = filters.values;
  const q = search.trim().toLowerCase();
  const rows = accounts.filter((row) => (!kind || row.roles.some((role) => role.key === kind))
    && (!status || (status === 'never' ? !row.lastLoginAt : row.isActive === (status === 'active')))
    && [row.name, row.email, row.phone, row.phone?.replace('+62', '0'), row.employeeNo].some((value) => value?.toLowerCase().includes(q)));
  const keep = remove.error instanceof ApiError && (remove.error.details as { reason?: string } | undefined)?.reason === 'HAS_HISTORY';
  const perms = [...new Set(roles.data?.flatMap((role) => role.permissions) ?? [])].sort();
  const pending = staff.isPending || residents.isPending;

  return <>
    <PageHeader title="Pengguna & hak akses" actions={<button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Tambah pengguna</button>} />
    <div className="tabs" role="tablist" aria-label="Tampilan pengguna">
      <button type="button" role="tab" aria-selected={tab === 'data'} className={tab === 'data' ? 'on' : ''} onClick={() => setTab('data')}>Data pengguna{!pending && <span>{accounts.length}</span>}</button>
      <button type="button" role="tab" aria-selected={tab === 'akses'} className={tab === 'akses' ? 'on' : ''} onClick={() => setTab('akses')}>Hak akses per role</button>
    </div>
    {tab === 'data' ? <Card>
      <ListFilters filters={filters} period={false} search="Nama, email, nomor HP, ID karyawan" status={{ active: 'Aktif', inactive: 'Nonaktif', never: 'Belum pernah login' }}
        kind={{ label: 'Role', options: [...(roles.data ?? []).map((role): [string, string] => [role.key, role.name]), [RESIDENT, 'Penghuni']] }} />
      {Boolean(toggle.error) && !removing && <ErrorState error={toggle.error} />}
      <QueryState pending={pending} error={staff.error ?? residents.error}>
        <PagedTable rows={rows} filterKey={filters.params.toString()} empty={accounts.length ? 'Tidak ada pengguna yang cocok' : 'Belum ada pengguna'} columns={[
          { label: 'Pengguna', sort: (row) => row.name, render: (row) => <div className="who"><span className="av" aria-hidden>{initials(row.name)}</span><div><b>{row.name}</b>{row.id === user?.id && <span className="text-muted"> (Anda)</span>}<p>{row.email}</p></div></div> },
          { label: 'Role', sort: roleNames, render: roleNames },
          { label: 'Nomor HP', render: (row) => <PhoneLink phone={row.phone?.replace('+62', '0')} /> },
          { label: 'ID karyawan', sort: (row) => row.employeeNo ?? '', render: (row) => row.employeeNo ?? '—' },
          { label: 'Login terakhir', sort: (row) => row.lastLoginAt ? Date.parse(row.lastLoginAt) : 0, render: (row) => row.lastLoginAt ? when(row.lastLoginAt) : <span className="text-muted">Belum pernah</span> },
          { label: 'Status', sort: (row) => row.isActive ? 0 : 1, render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', hideLabel: true, render: (row) => {
            const self = row.id === user?.id;
            const resident = isResident(row);
            return <RowMenu label={`Aksi untuk ${row.name}`} actions={[
              ...(resident ? [] : [{ label: 'Edit', onClick: () => setEditing(row) }]),
              ...(self ? [] : [
                { label: 'Reset password', onClick: () => { reset.reset(); setResetting(row); } },
                { label: row.isActive ? 'Nonaktifkan' : 'Aktifkan', disabled: toggle.isPending, onClick: () => toggle.mutate(row) },
              ]),
              ...(self || resident ? [] : [{ label: 'Hapus', danger: true, onClick: () => { remove.reset(); toggle.reset(); setRemoving(row); } }]),
            ]} />;
          } },
        ]} />
      </QueryState>
    </Card> : <Card>
      <QueryState pending={roles.isPending} error={roles.error}>
        <div className="scroll"><table className="perm"><thead><tr><th>Permission</th>{roles.data?.map((role) => <th key={role.id}>{role.name}</th>)}</tr></thead><tbody>
          {perms.map((perm) => <tr key={perm}><td>{perm}</td>{roles.data?.map((role) => <td key={role.id}>{role.permissions.includes(perm) ? <span className="yes"><Check size={16} aria-label="ya" /></span> : <span className="nope">—</span>}</td>)}</tr>)}
        </tbody></table></div>
      </QueryState>
    </Card>}

    <Modal side open={!!editing} title={editing === 'new' ? 'Tambah pengguna' : 'Edit pengguna'} onClose={() => setEditing(undefined)}>
      {editing && <AccountForm account={editing === 'new' ? undefined : editing} self={editing !== 'new' && editing.id === user?.id} staff={staff.data ?? []} roles={roles.data ?? []}
        onDone={() => { toast('Data pengguna disimpan'); setEditing(undefined); }} />}
    </Modal>
    <Modal open={!!resetting} title={`Reset password ${resetting?.name ?? ''}?`} onClose={() => setResetting(undefined)} footer={resetting && <>
      <button className="btn" onClick={() => setResetting(undefined)}>Batal</button>
      <button className="btn p" disabled={reset.isPending} aria-busy={reset.isPending} onClick={() => reset.mutate(resetting)}>{reset.isPending ? 'Memproses…' : 'Reset password'}</button>
    </>}>
      {reset.error ? <ErrorState error={reset.error} /> : <p>Password lama langsung tidak berlaku dan pengguna keluar dari semua perangkat. Password sementara muncul setelah ini untuk Anda berikan langsung ke orangnya.</p>}
    </Modal>
    <Modal open={!!temp} title="Password sementara" onClose={() => setTemp(undefined)}>
      {temp && <div className="space-y-3 text-sm">
        <p>Berikan password ini ke <b>{temp.email}</b>. Password hanya ditampilkan sekali.</p>
        <p className="rounded-panel border border-line bg-canvas p-3 font-mono text-base select-all">{temp.tempPassword}</p>
        <button className="btn" onClick={() => { void navigator.clipboard.writeText(temp.tempPassword).then(() => toast('Password disalin'), () => toast('Tidak bisa menyalin. Salin manual.', true)); }}><Copy size={15} aria-hidden />Salin</button>
      </div>}
    </Modal>
    <Modal open={!!removing} title={`Hapus ${removing?.name ?? 'pengguna'}?`} onClose={() => setRemoving(undefined)} footer={removing && <>
      <button className="btn" onClick={() => setRemoving(undefined)}>Batal</button>
      {!keep ? <button className="btn d" disabled={remove.isPending} aria-busy={remove.isPending} onClick={() => remove.mutate(removing)}>{remove.isPending ? 'Menghapus…' : 'Hapus permanen'}</button>
        : removing.isActive && <button className="btn p" disabled={toggle.isPending} onClick={() => toggle.mutate(removing)}>Nonaktifkan saja</button>}
    </>}>
      {remove.error ? <ErrorState error={toggle.error ?? remove.error} />
        : <p>Akun ini dihapus permanen dan tidak bisa dikembalikan. Kalau sudah pernah dipakai (ada catatan kerja, jadwal, atau notifikasi), akunnya hanya bisa dinonaktifkan.</p>}
    </Modal>
  </>;
}

function AccountForm({ account, self, staff, roles, onDone }: { account?: Account; self: boolean; staff: Account[]; roles: Role[]; onDone: () => void }) {
  const supervisors = staff.filter((row) => row.id !== account?.id && (row.isActive || row.id === account?.supervisorId));
  // Akun yang telanjur dibuat tidak dibuat dua kali kalau langkah berikutnya gagal.
  const [createdId, setCreatedId] = useState<string>();
  const [savedRole, setSavedRole] = useState(account?.roles[0]?.key);
  const save = useWrite(async (form: FormData) => {
    const input = { name: Text(form, 'name'), email: Text(form, 'email'), phone: Text(form, 'phone'), employeeNo: Text(form, 'employeeNo') };
    const supervisorId = Text(form, 'supervisorId') || null;
    const roleKey = Text(form, 'role');
    let id = account?.id ?? createdId;
    let currentRole = savedRole;
    if (!id) {
      id = (await post<{ id: string }>('/users', { ...input, roleKey, password: String(form.get('password') ?? '') })).data.id;
      currentRole = roleKey;
      setCreatedId(id);
      setSavedRole(roleKey);
      if (!supervisorId) return;
    }
    await patch(`/users/${id}/profile`, { ...input, supervisorId });
    if (!self && roleKey !== currentRole) await patch(`/users/${id}`, { roleKey });
  }, onDone);
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
    <label>Nama lengkap<input name="name" required minLength={2} maxLength={120} defaultValue={account?.name} /></label>
    <label>Role<select name="role" required disabled={self} defaultValue={account?.roles[0]?.key ?? ''}><option value="">Pilih role</option>{roles.map((role) => <option key={role.id} value={role.key}>{role.name}</option>)}</select></label>
    <label>Nomor HP (opsional)<input name="phone" type="tel" maxLength={30} defaultValue={account?.phone ?? ''} placeholder="0812…" /></label>
    <label>ID karyawan (opsional)<input name="employeeNo" maxLength={40} defaultValue={account?.employeeNo ?? ''} /></label>
    <label className="md:col-span-2">Atasan (opsional)<select name="supervisorId" defaultValue={account?.supervisorId ?? ''}><option value="">Belum ditentukan</option>{supervisors.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <label className="md:col-span-2">Email untuk login<input name="email" type="email" required maxLength={160} autoComplete="off" defaultValue={account?.email} /></label>
    {!account && <label className="md:col-span-2">Password awal (minimal 10 karakter)<input name="password" type="password" required minLength={10} maxLength={120} autoComplete="new-password" /></label>}
    {self && <p className="note md:col-span-2">Role akun sendiri tidak bisa diubah. Ganti password Anda di menu Pengaturan aplikasi.</p>}
  </Form>;
}
