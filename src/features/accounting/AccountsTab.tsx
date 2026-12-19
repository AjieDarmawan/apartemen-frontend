'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { downloadCsv } from '@/lib/csv';
import { ACCOUNT_TYPES, amount, FLOW_GROUPS, type Account, type BookFilter, type Profile } from './shared';

/** Urutkan akun sebagai pohon: induk lalu anak-anaknya, dengan kedalaman untuk indentasi. */
function asTree(accounts: Account[]) {
  const children = new Map<string | null, Account[]>();
  for (const acc of accounts) children.set(acc.parentId, [...(children.get(acc.parentId) ?? []), acc]);
  const out: (Account & { depth: number; total: number })[] = [];
  // Saldo induk = jumlah anak di sisi normal induk; akun pengurang (sisi normal berlawanan) mengurangi.
  const walk = (parent: string | null, depth: number, side: string): number => {
    let sum = 0;
    for (const acc of (children.get(parent) ?? []).sort((a, b) => a.code.localeCompare(b.code))) {
      const index = out.push({ ...acc, depth, total: 0 }) - 1;
      const total = acc.isPostable ? acc.balance : walk(acc.id, depth + 1, acc.normalBalance);
      out[index]!.total = total;
      sum += acc.normalBalance === side ? total : -total;
    }
    return sum;
  };
  walk(null, 0, 'DEBIT');
  return out;
}

/** Bagan akun beserta saldo per hari ini; akun baru ditambahkan di bawah akun induk. */
export function AccountsTab({ profile, book, bookSelect }: { profile: Profile; book: BookFilter; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const toast = useToast();
  const accounts = useResource<Account[]>(`/accounting/accounts?book=${book}`);
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [adding, setAdding] = useState<Account>();
  const [editing, setEditing] = useState<Account>();
  const rows = useMemo(() => asTree(accounts.data ?? []), [accounts.data]);
  const term = q.trim().toLowerCase();
  const shown = rows.filter((acc) => (!type || acc.type === type) && (showInactive || acc.isActive)
    && (!term || acc.code.includes(term) || acc.name.toLowerCase().includes(term)));
  const manage = can('accounting.settings');
  const create = useWrite((form: FormData) => post('/accounting/accounts', {
    parentId: adding!.id, code: Text(form, 'code'), name: Text(form, 'name'), contra: form.get('contra') === 'on',
    cashFlowGroup: Text(form, 'cashFlowGroup') || null, description: Text(form, 'description') || null,
  }), () => { toast('Akun ditambahkan'); setAdding(undefined); });
  const update = useWrite((form: FormData) => patch(`/accounting/accounts/${editing!.id}`, {
    code: Text(form, 'code'), name: Text(form, 'name'), cashFlowGroup: Text(form, 'cashFlowGroup') || null, description: Text(form, 'description') || null,
    isActive: form.get('isActive') === 'on',
  }), () => { toast('Akun diperbarui'); setEditing(undefined); });
  const exportCsv = () => downloadCsv(`bagan-akun-${profile.today}.csv`, [
    ['Kode', 'Nama akun', 'Jenis', 'Saldo normal', 'Rinci', 'Kode sistem', 'Aktif', 'Saldo'],
    ...rows.map((acc) => [acc.code, acc.name, ACCOUNT_TYPES[acc.type], acc.normalBalance === 'DEBIT' ? 'Debit' : 'Kredit', acc.isPostable ? 'Ya' : 'Induk', acc.systemKey, acc.isActive ? 'Ya' : 'Tidak', acc.total]),
  ]);
  return <Card title="Bagan akun" subtitle={`Saldo per ${profile.today}. Akun bertanda Sistem dipakai jurnal otomatis dan tidak bisa dinonaktifkan.`}
    actions={<button className="btn s" onClick={exportCsv} disabled={!rows.length}>Unduh CSV</button>}>
    <div className="list-filters">
      <label>Cari<input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Kode atau nama akun" /></label>
      <label>Jenis<select value={type} onChange={(event) => setType(event.target.value)}>
        <option value="">Semua jenis</option>{Object.entries(ACCOUNT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      {bookSelect}
      <label className="flex-row items-center gap-2"><input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />Tampilkan nonaktif</label>
    </div>
    <QueryState pending={accounts.isPending} error={accounts.error}>
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr><th scope="col">Kode</th><th scope="col">Nama akun</th><th scope="col">Jenis</th><th scope="col" className="text-right">Saldo</th>{manage && <th scope="col">Aksi</th>}</tr></thead>
        <tbody>{shown.map((acc) => <tr key={acc.id} className={acc.isActive ? '' : 'opacity-60'}>
          <td className="tabular-nums">{acc.code}</td>
          <td style={{ paddingLeft: `${0.75 + acc.depth * 1.1}rem` }}>{acc.isPostable ? acc.name : <b>{acc.name}</b>}
            {acc.systemKey && <> <Chip color="--blu">Sistem</Chip></>}{!acc.isActive && <> <Chip color="--gry">Nonaktif</Chip></>}
            {acc.normalBalance !== (['ASSET', 'COGS', 'EXPENSE', 'OTHER_EXPENSE'].includes(acc.type) ? 'DEBIT' : 'CREDIT') && <span className="text-xs text-muted"> (pengurang)</span>}</td>
          <td className="text-sm text-muted">{ACCOUNT_TYPES[acc.type]}</td>
          <td className="text-right tabular-nums">{acc.isPostable ? amount(acc.total) : <b>{amount(acc.total)}</b>}</td>
          {manage && <td>{acc.isPostable
            ? <button className="btn s" onClick={() => { update.reset(); setEditing(acc); }}>Ubah</button>
            : <button className="btn s" onClick={() => { create.reset(); setAdding(acc); }}><Plus size={14} aria-hidden />Sub-akun</button>}</td>}
        </tr>)}</tbody>
      </table></div>
      {!shown.length && <p className="empty">Tidak ada akun yang cocok</p>}
    </QueryState>
    <Modal side open={!!adding} title={adding && `Akun baru di bawah ${adding.code} ${adding.name}`} onClose={() => { if (!create.isPending) setAdding(undefined); }}>
      {adding && <Form onSubmit={(form) => create.mutate(form)} pending={create.isPending} error={create.error} action="Tambah akun">
        <label>Kode<input name="code" required pattern="[0-9][0-9.\-]{0,19}" placeholder={`${adding.code.slice(0, 2)}..`} /></label>
        <label>Nama akun<input name="name" required minLength={2} maxLength={120} /></label>
        <label>Kelompok arus kas<select name="cashFlowGroup" defaultValue={adding.cashFlowGroup ?? ''}>
          <option value="">Bukan kas / tidak ada</option>{Object.entries(FLOW_GROUPS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="flex-row items-center gap-2"><input name="contra" type="checkbox" />Akun pengurang (mis. akumulasi penyusutan)</label>
        <label className="md:col-span-2">Keterangan<input name="description" maxLength={300} /></label>
        <p className="text-sm text-muted md:col-span-2">Jenis akun mengikuti induknya: {ACCOUNT_TYPES[adding.type]}.</p>
      </Form>}
    </Modal>
    <Modal side open={!!editing} title={editing && `Ubah akun ${editing.code}`} onClose={() => { if (!update.isPending) setEditing(undefined); }}>
      {editing && <Form onSubmit={(form) => update.mutate(form)} pending={update.isPending} error={update.error} action="Simpan">
        <label>Kode<input name="code" required defaultValue={editing.code} pattern="[0-9][0-9.\-]{0,19}" /></label>
        <label>Nama akun<input name="name" required minLength={2} maxLength={120} defaultValue={editing.name} /></label>
        <label>Kelompok arus kas<select name="cashFlowGroup" defaultValue={editing.cashFlowGroup ?? ''}>
          <option value="">Bukan kas / tidak ada</option>{Object.entries(FLOW_GROUPS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="flex-row items-center gap-2"><input name="isActive" type="checkbox" defaultChecked={editing.isActive} disabled={!!editing.systemKey} />Aktif</label>
        {editing.systemKey && <input type="hidden" name="isActive" value="on" />}
        <label className="md:col-span-2">Keterangan<input name="description" maxLength={300} defaultValue={editing.description ?? ''} /></label>
        <p className="text-sm text-muted md:col-span-2">Akun hanya bisa dinonaktifkan bila saldonya nol. Riwayat jurnalnya tetap tersimpan.</p>
      </Form>}
    </Modal>
  </Card>;
}
