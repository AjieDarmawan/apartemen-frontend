'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { AccountOptions, amount, bookLabel, JOURNAL_STATUS, JOURNAL_STATUS_COLOR, SOURCE_TYPES, useAccounts, type BookFilter, type Profile } from './shared';

type Entry = {
  id: string; number: string; book: string; entryDate: string; originalDate: string | null; memo: string; sourceType: string; status: string;
  total: number; createdBy: string | null; reversalOf: string | null;
};
type Detail = Entry & {
  createdByName: string | null; approvedByName: string | null; approvedAt: string | null; rejectReason: string | null;
  reversedBy: { id: string; number: string } | null; reversalOfEntry: { id: string; number: string } | null;
  lines: { id: string; lineNo: number; accountCode: string; accountName: string; debit: number; credit: number; memo: string | null; propertyName: string | null; unitNumber: string | null }[];
};
type Line = { key: number; accountId: string; debit: string; credit: string; propertyId: string; memo: string };

/** Daftar jurnal semua sumber; jurnal manual dibuat, disetujui, dan dibalik dari sini. */
export function JournalsTab({ profile, book, bookSelect }: { profile: Profile; book: BookFilter; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const filters = useFilters({ from: `${profile.today.slice(0, 7)}-01`, to: profile.today }, 'sourceType');
  const list = useList<Entry>(`/accounting/journals?${filters.params}&book=${book}`);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  return <Card title="Jurnal" subtitle="Semua jurnal yang tercatat. Jurnal dari transaksi (tagihan, pembayaran, dst.) dikoreksi lewat dokumen asalnya."
    actions={can('accounting.journal') && book !== 'ALL' && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Jurnal manual</button>}>
    <ListFilters filters={filters} search="Nomor atau keterangan" status={JOURNAL_STATUS} kind={{ label: 'Asal', options: SOURCE_TYPES }} periodLabel="Tanggal" />
    {bookSelect && <div className="list-filters">{bookSelect}</div>}
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada jurnal pada periode ini" columns={[
        { label: 'Tanggal', render: (row) => <>{fd(row.entryDate, true)}<p className="text-xs text-muted">{row.number}</p></> },
        { label: 'Keterangan', render: (row) => <>{row.memo}<p className="text-xs text-muted">{SOURCE_TYPES[row.sourceType] ?? row.sourceType}
          {book === 'ALL' && ` · ${bookLabel(row.book, profile)}`}{row.originalDate && ` · tanggal asli ${fd(row.originalDate, true)}`}</p></> },
        { label: 'Jumlah', render: (row) => <b>{rp(row.total)}</b> },
        { label: 'Status', render: (row) => <Chip color={JOURNAL_STATUS_COLOR[row.status] ?? '--gry'}>{JOURNAL_STATUS[row.status] ?? row.status}</Chip> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Detail</button> },
      ]} />{list.pages}
    </QueryState>
    <ManualJournal open={creating} profile={profile} book={book === 'ALL' ? 'OPERATOR' : book} onClose={() => setCreating(false)} />
    <JournalDetail id={openId} profile={profile} onClose={() => setOpenId(undefined)} onOpen={setOpenId} />
  </Card>;
}

let nextKey = 1;
const blankLine = (): Line => ({ key: nextKey++, accountId: '', debit: '', credit: '', propertyId: '', memo: '' });

function ManualJournal({ open, profile, book, onClose }: { open: boolean; profile: Profile; book: string; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const accounts = useAccounts(open);
  const properties = useResource<{ id: string; name: string }[]>('/properties', open && can('unit.view'));
  const [lines, setLines] = useState<Line[]>(() => [blankLine(), blankLine()]);
  const debit = lines.reduce((sum, line) => sum + (Number(line.debit) || 0), 0);
  const credit = lines.reduce((sum, line) => sum + (Number(line.credit) || 0), 0);
  const balanced = debit > 0 && debit === credit;
  const set = (key: number, patch: Partial<Line>) => setLines((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const save = useWrite((form: FormData) => post<Entry>('/accounting/journals', {
    book, date: Text(form, 'date'), memo: Text(form, 'memo'),
    lines: lines.filter((line) => line.accountId).map((line) => ({
      accountId: line.accountId, debit: Number(line.debit) || 0, credit: Number(line.credit) || 0, propertyId: line.propertyId || null, memo: line.memo || undefined,
    })),
  }), ({ data }) => {
    toast(data.status === 'PENDING_APPROVAL' ? `Jurnal ${data.number} menunggu persetujuan` : `Jurnal ${data.number} diposting`);
    setLines([blankLine(), blankLine()]);
    onClose();
  });
  return <Modal open={open} wide title={`Jurnal manual · ${bookLabel(book, profile)}`} onClose={() => { if (!save.isPending) onClose(); }}
    description={`Di atas ${rp(profile.manualApprovalAbove)} perlu disetujui pemegang izin persetujuan jurnal.`}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan jurnal" disabled={!balanced}>
      <label>Tanggal<input name="date" type="date" required min={profile.startDate ?? undefined} defaultValue={profile.today} /></label>
      <label>Keterangan<input name="memo" required minLength={3} maxLength={500} placeholder="Mis. koreksi salah akun pengeluaran Nov" /></label>
      <div className="md:col-span-2 space-y-2">
        {accounts.error && <ErrorState error={accounts.error} />}
        <div className="overflow-x-auto"><table className="w-full text-left">
          <thead><tr><th scope="col">Akun</th><th scope="col">Debit</th><th scope="col">Kredit</th><th scope="col">Properti</th><th scope="col">Catatan</th><th scope="col"><span className="sr-only">Hapus</span></th></tr></thead>
          <tbody>{lines.map((line, i) => <tr key={line.key}>
            <td><select aria-label={`Akun baris ${i + 1}`} value={line.accountId} onChange={(event) => set(line.key, { accountId: event.target.value })}>
              <option value="">Pilih akun</option>{accounts.data && <AccountOptions accounts={accounts.data} />}
            </select></td>
            <td><input aria-label={`Debit baris ${i + 1}`} type="number" min={0} value={line.debit} onChange={(event) => set(line.key, { debit: event.target.value, credit: event.target.value ? '' : line.credit })} /></td>
            <td><input aria-label={`Kredit baris ${i + 1}`} type="number" min={0} value={line.credit} onChange={(event) => set(line.key, { credit: event.target.value, debit: event.target.value ? '' : line.debit })} /></td>
            <td><select aria-label={`Properti baris ${i + 1}`} value={line.propertyId} onChange={(event) => set(line.key, { propertyId: event.target.value })}>
              <option value="">–</option>{properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select></td>
            <td><input aria-label={`Catatan baris ${i + 1}`} maxLength={300} value={line.memo} onChange={(event) => set(line.key, { memo: event.target.value })} /></td>
            <td><button type="button" className="btn s d" aria-label={`Hapus baris ${i + 1}`} disabled={lines.length <= 2}
              onClick={() => setLines((rows) => rows.filter((row) => row.key !== line.key))}><Trash2 size={15} aria-hidden /></button></td>
          </tr>)}</tbody>
          <tfoot><tr><th scope="row">Total</th><td><b>{rp(debit)}</b></td><td><b>{rp(credit)}</b></td><td colSpan={3}>
            {balanced ? <Chip color="--grn">Seimbang</Chip> : <span className="text-sm text-muted">{debit || credit ? `Selisih ${rp(Math.abs(debit - credit))}` : 'Isi debit dan kredit'}</span>}
          </td></tr></tfoot>
        </table></div>
        <button type="button" className="btn s" onClick={() => setLines((rows) => [...rows, blankLine()])}><Plus size={15} aria-hidden />Tambah baris</button>
      </div>
    </Form>
  </Modal>;
}

function JournalDetail({ id, profile, onClose, onOpen }: { id?: string; profile: Profile; onClose: () => void; onOpen: (id: string) => void }) {
  const { user, can } = useAuth();
  const toast = useToast();
  const detail = useResource<Detail>(`/accounting/journals/${id}`, !!id);
  const entry = id ? detail.data : undefined;
  const [mode, setMode] = useState<'reject' | 'reverse'>();
  const close = () => { setMode(undefined); onClose(); };
  const approve = useWrite(() => post(`/accounting/journals/${id}/approve`), () => toast('Jurnal disetujui dan diposting'));
  const decide = useWrite((form: FormData) => mode === 'reject'
    ? post(`/accounting/journals/${id}/reject`, { reason: Text(form, 'reason') })
    : post<{ id: string; number: string }>(`/accounting/journals/${id}/reverse`, { reason: Text(form, 'reason'), date: Text(form, 'date') || undefined }),
  (result) => { toast(mode === 'reject' ? 'Jurnal ditolak' : `Jurnal pembalik ${(result as { data: { number: string } }).data.number} dibuat`); setMode(undefined); });
  const mine = entry?.createdBy === user?.id;
  return <Modal open={!!id} wide title={entry ? `Jurnal ${entry.number}` : 'Jurnal'} onClose={close}>
    <QueryState pending={detail.isPending} error={detail.error}>{entry && <div className="space-y-4">
      <div className="grid gap-2 text-sm md:grid-cols-2">
        <p><span className="text-muted">Tanggal</span><br />{fd(entry.entryDate, true)}{entry.originalDate && <span className="text-muted"> (asli {fd(entry.originalDate, true)}, digeser karena periode ditutup)</span>}</p>
        <p><span className="text-muted">Status</span><br /><Chip color={JOURNAL_STATUS_COLOR[entry.status] ?? '--gry'}>{JOURNAL_STATUS[entry.status]}</Chip></p>
        <p><span className="text-muted">Asal</span><br />{SOURCE_TYPES[entry.sourceType] ?? entry.sourceType}{profile.bookMode === 'SEPARATE' && ` · ${bookLabel(entry.book, profile)}`}</p>
        <p><span className="text-muted">Dibuat / disetujui</span><br />{entry.createdByName ?? 'Sistem'}{entry.approvedByName && ` · disetujui ${entry.approvedByName}`}</p>
        <p className="md:col-span-2"><span className="text-muted">Keterangan</span><br />{entry.memo}</p>
        {entry.rejectReason && <p className="md:col-span-2"><span className="text-muted">Alasan ditolak</span><br />{entry.rejectReason}</p>}
        {entry.reversedBy && <p><span className="text-muted">Dibalik oleh</span><br /><button className="btn s" onClick={() => onOpen(entry.reversedBy!.id)}>{entry.reversedBy.number}</button></p>}
        {entry.reversalOfEntry && <p><span className="text-muted">Membalik</span><br /><button className="btn s" onClick={() => onOpen(entry.reversalOfEntry!.id)}>{entry.reversalOfEntry.number}</button></p>}
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr><th scope="col">Akun</th><th scope="col">Keterangan</th><th scope="col" className="text-right">Debit</th><th scope="col" className="text-right">Kredit</th></tr></thead>
        <tbody>{entry.lines.map((line) => <tr key={line.id}>
          <td>{line.accountCode} · {line.accountName}</td>
          <td className="text-sm text-muted">{[line.memo, line.propertyName, line.unitNumber && `Unit ${line.unitNumber}`].filter(Boolean).join(' · ') || '–'}</td>
          <td className="text-right tabular-nums">{amount(line.debit)}</td><td className="text-right tabular-nums">{amount(line.credit)}</td>
        </tr>)}</tbody>
        <tfoot><tr><th scope="row" colSpan={2}>Total</th><td className="text-right tabular-nums"><b>{amount(entry.total)}</b></td><td className="text-right tabular-nums"><b>{amount(entry.total)}</b></td></tr></tfoot>
      </table></div>
      {Boolean(approve.error) && <ErrorState error={approve.error} />}
      {!mode && <div className="flex flex-wrap gap-2">
        {entry.status === 'PENDING_APPROVAL' && can('accounting.approve') && (mine
          ? <p className="text-sm text-muted">Jurnal ini Anda buat sendiri, jadi harus disetujui orang lain.</p>
          : <><button className="btn p" aria-busy={approve.isPending} disabled={approve.isPending} onClick={() => approve.mutate(undefined)}>Setujui &amp; posting</button>
            <button className="btn d" onClick={() => { decide.reset(); setMode('reject'); }}>Tolak</button></>)}
        {entry.status === 'POSTED' && ['MANUAL', 'RECURRING'].includes(entry.sourceType) && can('accounting.journal') &&
          <button className="btn d" onClick={() => { decide.reset(); setMode('reverse'); }}>Buat jurnal pembalik</button>}
      </div>}
      {mode && <Form onSubmit={(form) => decide.mutate(form)} pending={decide.isPending} error={decide.error} action={mode === 'reject' ? 'Tolak jurnal' : 'Buat jurnal pembalik'}>
        {mode === 'reverse' && <label>Tanggal pembalik<input name="date" type="date" defaultValue={profile.today} min={profile.startDate ?? undefined} /></label>}
        <label className={mode === 'reject' ? 'md:col-span-2' : ''}>Alasan<input name="reason" required minLength={3} maxLength={300} placeholder={mode === 'reject' ? 'Mis. akun salah, nominal tidak sesuai nota' : 'Mis. salah akun, diganti jurnal baru'} /></label>
        <button type="button" className="btn s md:col-span-2 justify-self-start" onClick={() => setMode(undefined)}>Batal</button>
      </Form>}
    </div>}</QueryState>
  </Modal>;
}
