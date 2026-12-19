'use client';

import { useState } from 'react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { api, get, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { ACCOUNT_TYPES, amount, bookLabel, useAccounts, type Book, type Profile } from './shared';

type Opening = { id: string; number: string; entryDate: string; total: number; lines: { accountId: string; code: string; name: string; systemKey: string | null; debit: number; credit: number }[] };
type Access = { id: string; name: string; email: string; books: Book[]; restricted: boolean };
const put = <T,>(path: string, body: unknown) => api<T>(path, { method: 'PUT', body: JSON.stringify(body) });

/** Aktivasi akuntansi, mode pembukuan, saldo awal, dan akses per buku. */
export function SetupTab({ profile, book, bookSelect }: { profile: Profile; book: Book; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  return <div className="space-y-4">
    <ProfileCard profile={profile} />
    {profile.active && <OpeningCard profile={profile} book={book} bookSelect={bookSelect} />}
    {profile.active && profile.bookMode === 'SEPARATE' && can('accounting.settings') && <AccessCard profile={profile} />}
  </div>;
}

function ProfileCard({ profile }: { profile: Profile }) {
  const { can } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState(profile.bookMode);
  const editable = can('accounting.settings');
  const save = useWrite((form: FormData) => put<{ backfilled: number }>('/accounting/profile', {
    startDate: profile.active ? undefined : Text(form, 'startDate'), bookMode: mode,
    estateName: mode === 'SEPARATE' ? Text(form, 'estateName') || null : null,
    ...(mode === 'SEPARATE' ? { parkingBook: Text(form, 'parkingBook'), facilityBook: Text(form, 'facilityBook') } : {}), manualApprovalAbove: NumberField(form, 'manualApprovalAbove'),
  }), ({ data }) => toast(profile.active ? 'Pengaturan akuntansi disimpan' : data.backfilled ? `Akuntansi diaktifkan, ${data.backfilled} jurnal dibuat dari transaksi yang sudah ada` : 'Akuntansi diaktifkan'));
  const firstOfMonth = `${profile.today.slice(0, 7)}-01`;
  return <Card title={profile.active ? 'Pengaturan pembukuan' : 'Aktifkan akuntansi'}
    subtitle={profile.active ? `Aktif sejak ${fd(profile.startDate!, true)}. Tanggal mulai tidak bisa diubah setelah ada jurnal.`
      : 'Pilih tanggal mulai pembukuan (tanggal 1). Transaksi yang sudah terjadi sejak tanggal ini langsung dijurnal, dan setelah itu tanggal mulai tidak bisa diubah. Posisi sebelumnya diisi sebagai saldo awal.'}>
    {!editable ? <dl className="grid gap-2 text-sm md:grid-cols-2">
      <div><dt className="text-muted">Mode pembukuan</dt><dd>{profile.bookMode === 'SEPARATE' ? 'Dipisah: Operator dan Pengelola gedung' : 'Digabung (satu buku)'}</dd></div>
      <div><dt className="text-muted">Batas persetujuan jurnal manual</dt><dd>{rp(profile.manualApprovalAbove)}</dd></div>
    </dl> : <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={profile.active ? 'Simpan pengaturan' : 'Aktifkan akuntansi'}>
      <label>Tanggal mulai<input name="startDate" type="date" required={!profile.active} disabled={profile.active}
        defaultValue={profile.startDate ?? firstOfMonth} pattern="\d{4}-\d{2}-01" title="Harus tanggal 1" /></label>
      <label>Batas persetujuan jurnal manual (Rp)<input name="manualApprovalAbove" type="number" min={0} required defaultValue={profile.manualApprovalAbove} /></label>
      <fieldset className="md:col-span-2 space-y-2">
        <legend className="font-semibold">Mode pembukuan</legend>
        <label className="flex items-start gap-2"><input type="radio" className="mt-1 shrink-0" name="mode" checked={mode === 'COMBINED'} onChange={() => setMode('COMBINED')} />
          <span><b>Digabung</b><br /><span className="text-sm text-muted">Sewa, iuran gedung, dan sinking fund dalam satu buku. Cocok bila operator juga pengelola gedung.</span></span></label>
        <label className="flex items-start gap-2"><input type="radio" className="mt-1 shrink-0" name="mode" checked={mode === 'SEPARATE'} onChange={() => setMode('SEPARATE')} />
          <span><b>Dipisah</b><br /><span className="text-sm text-muted">Buku Operator untuk usaha sewa, buku Pengelola gedung untuk IPL, service charge, sinking fund, dan biaya area bersama (mis. milik PPPSRS). Tentukan sejak awal: mode gabung tidak bisa dipisah lagi setelah ada jurnal iuran, parkir, atau fasilitas, dan sebaliknya mode pisah tidak bisa digabung setelah buku gedung terisi.</span></span></label>
      </fieldset>
      {mode === 'SEPARATE' && <label className="md:col-span-2">Nama buku gedung<input name="estateName" maxLength={120} defaultValue={profile.estateName ?? ''} placeholder="Mis. PPPSRS Apartemen Mawar" /></label>}
      {mode === 'SEPARATE' && ([['parkingBook', 'Pendapatan parkir masuk buku'], ['facilityBook', 'Pendapatan fasilitas masuk buku']] as const).map(([name, label]) =>
        <label key={name}>{label}<select name={name} defaultValue={profile[name]}>
          <option value="ESTATE">{bookLabel('ESTATE', profile)}</option><option value="OPERATOR">Operator</option>
        </select></label>)}
    </Form>}
  </Card>;
}

function OpeningCard({ profile, book, bookSelect }: { profile: Profile; book: Book; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const toast = useToast();
  const opening = useResource<Opening | null>(`/accounting/opening?book=${book}`);
  const accounts = useAccounts();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Record<string, { debit: string; credit: string }>>({});
  const [cancelling, setCancelling] = useState(false);
  const usable = (accounts.data ?? []).filter((acc) => acc.isPostable && acc.isActive && !['OPENING_EQUITY', 'UNEARNED_REVENUE'].includes(acc.systemKey ?? '')
    && ['ASSET', 'LIABILITY', 'EQUITY'].includes(acc.type));
  const debit = Object.values(values).reduce((sum, v) => sum + (Number(v.debit) || 0), 0);
  const credit = Object.values(values).reduce((sum, v) => sum + (Number(v.credit) || 0), 0);
  const save = useWrite(() => post('/accounting/opening', {
    book, lines: Object.entries(values).map(([accountId, v]) => ({ accountId, debit: Number(v.debit) || 0, credit: Number(v.credit) || 0 })).filter((l) => l.debit || l.credit),
  }), () => { toast('Saldo awal diposting'); setEditing(false); setValues({}); });
  const cancel = useWrite((form: FormData) => post('/accounting/opening/cancel', { book, reason: Text(form, 'reason') }),
    () => { toast('Saldo awal dibatalkan'); setCancelling(false); });
  const manage = can('accounting.close');
  const data = opening.data;
  const [notes, setNotes] = useState<Record<string, string>>({});
  const suggest = useWrite(async () => (await get<{ accountId: string; debit: number; credit: number; note: string }[]>(`/accounting/opening/suggest?book=${book}`)).data, (rows) => {
    setValues((all) => ({ ...all, ...Object.fromEntries(rows.map((row) => [row.accountId, { debit: row.debit ? String(row.debit) : '', credit: row.credit ? String(row.credit) : '' }])) }));
    setNotes(Object.fromEntries(rows.map((row) => [row.accountId, row.note])));
    toast(rows.length ? `${rows.length} saldo diisi dari data yang ada; periksa sebelum posting` : 'Tidak ada piutang, deposit, atau tagihan terbuka');
  });
  return <Card title={`Saldo awal${profile.bookMode === 'SEPARATE' ? ` · ${bookLabel(book, profile)}` : ''}`}
    subtitle={`Posisi aset, kewajiban, dan modal per ${fd(profile.startDate!, true)}. Selisihnya otomatis masuk akun Ekuitas saldo awal.`}
    actions={manage && !editing && (data
      ? <button className="btn s d" onClick={() => { cancel.reset(); setCancelling(true); }}>Batalkan saldo awal</button>
      : <button className="btn p" onClick={() => { save.reset(); setEditing(true); }}>Isi saldo awal</button>)}>
    {bookSelect && <div className="list-filters">{bookSelect}</div>}
    <QueryState pending={opening.isPending} error={opening.error}>
      {editing ? <QueryState pending={accounts.isPending} error={accounts.error}><div className="space-y-3">
        <div className="overflow-x-auto"><table className="w-full text-left">
          <thead><tr><th scope="col">Akun</th><th scope="col">Debit</th><th scope="col">Kredit</th></tr></thead>
          <tbody>{usable.map((acc) => {
            const v = values[acc.id] ?? { debit: '', credit: '' };
            const set = (patch: Partial<typeof v>) => setValues((all) => ({ ...all, [acc.id]: { ...v, ...patch } }));
            return <tr key={acc.id}>
              <td>{acc.code} · {acc.name}<p className="text-xs text-muted">{notes[acc.id] ?? ACCOUNT_TYPES[acc.type]}</p></td>
              <td><input aria-label={`Debit ${acc.name}`} type="number" min={0} value={v.debit} onChange={(event) => set({ debit: event.target.value, credit: event.target.value ? '' : v.credit })} /></td>
              <td><input aria-label={`Kredit ${acc.name}`} type="number" min={0} value={v.credit} onChange={(event) => set({ credit: event.target.value, debit: event.target.value ? '' : v.debit })} /></td>
            </tr>;
          })}</tbody>
          <tfoot><tr><th scope="row">Total</th><td><b>{rp(debit)}</b></td><td><b>{rp(credit)}</b></td></tr>
            <tr><th scope="row">Ekuitas saldo awal (otomatis)</th><td>{credit > debit ? rp(credit - debit) : '–'}</td><td>{debit > credit ? rp(debit - credit) : '–'}</td></tr></tfoot>
        </table></div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn s" aria-busy={suggest.isPending} disabled={suggest.isPending} onClick={() => suggest.mutate(undefined)}>Isi dari data yang ada</button>
          <p className="text-sm text-muted">Mengisi piutang sewa, deposit yang dipegang, dan piutang iuran. Kas, bank, aset, dan modal diisi manual dengan saldo per {fd(profile.startDate!, true)}, bukan saldo hari ini, karena transaksi sesudahnya sudah dijurnal. Sewa yang sudah ditagih tetapi belum dijalani dihitung otomatis dari booking saat saldo awal diposting.</p>
        </div>
        {Boolean(suggest.error) && <ErrorState error={suggest.error} />}
        <Form onSubmit={() => save.mutate(undefined)} pending={save.isPending} error={save.error} action="Posting saldo awal" disabled={!debit && !credit}>
          <button type="button" className="btn s justify-self-start" onClick={() => setEditing(false)}>Batal</button>
        </Form>
      </div></QueryState> : data ? <>
        <p className="mb-3 text-sm text-muted">Jurnal {data.number} · {fd(data.entryDate, true)} · total {rp(data.total)}</p>
        <DataTable rows={data.lines.map((line) => ({ ...line, id: line.accountId }))} columns={[
          { label: 'Akun', render: (line) => <>{line.code} · {line.name}{line.systemKey === 'OPENING_EQUITY' && <> <Chip color="--blu">Otomatis</Chip></>}</> },
          { label: 'Debit', render: (line) => <span className="tabular-nums">{amount(line.debit)}</span> },
          { label: 'Kredit', render: (line) => <span className="tabular-nums">{amount(line.credit)}</span> },
        ]} />
      </> : <p className="empty">Belum ada saldo awal. Laporan tetap bisa dipakai, tetapi neraca belum mencerminkan posisi sebelum tanggal mulai.</p>}
    </QueryState>
    <Modal open={cancelling} title="Batalkan saldo awal" onClose={() => { if (!cancel.isPending) setCancelling(false); }}>
      <Form onSubmit={(form) => cancel.mutate(form)} pending={cancel.isPending} error={cancel.error} action="Batalkan saldo awal">
        <p className="text-sm text-muted md:col-span-2">Sistem membuat jurnal pembalik, lalu saldo awal baru bisa diisi ulang.</p>
        <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. saldo bank salah ketik" /></label>
      </Form>
    </Modal>
  </Card>;
}

function AccessCard({ profile }: { profile: Profile }) {
  const toast = useToast();
  const users = useResource<Access[]>('/accounting/book-access');
  const save = useWrite(({ userId, books }: { userId: string; books: Book[] }) => put(`/accounting/book-access/${userId}`, { books }), () => toast('Akses buku disimpan'));
  const toggle = (user: Access, book: Book) => {
    const books = user.books.includes(book) ? user.books.filter((b) => b !== book) : [...user.books, book];
    if (books.length) save.mutate({ userId: user.id, books });
  };
  return <Card title="Akses per buku" subtitle="Batasi staf hanya melihat buku tertentu, mis. staf PPPSRS hanya buku gedung. Tanpa batasan, staf melihat kedua buku.">
    {Boolean(save.error) && <ErrorState error={save.error} />}
    <QueryState pending={users.isPending} error={users.error}>
      <DataTable rows={users.data ?? []} empty="Belum ada staf dengan izin keuangan" columns={[
        { label: 'Staf', render: (user) => <>{user.name}<p className="text-xs text-muted">{user.email}</p></> },
        ...(['OPERATOR', 'ESTATE'] as const).map((book) => ({
          label: bookLabel(book, profile),
          render: (user: Access) => <input type="checkbox" aria-label={`${user.name}: ${bookLabel(book, profile)}`} checked={user.books.includes(book)}
            disabled={save.isPending || (user.books.length === 1 && user.books.includes(book))} onChange={() => toggle(user, book)} />,
        })),
      ]} />
    </QueryState>
  </Card>;
}
