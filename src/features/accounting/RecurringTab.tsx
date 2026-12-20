'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { AccountOptions, bookLabel, JOURNAL_STATUS, useAccounts, type BookFilter, type Profile } from './shared';

type Line = { accountId: string; debit: number; credit: number; propertyId?: string | null; memo?: string };
type Recurring = { id: string; name: string; book: string; everyMonths: number; nextDate: string; endDate: string | null; autoReverse: boolean; isActive: boolean; total: number; lines: Line[]; runs: { id: string; runDate: string; reverseOn: string | null; reversed: boolean; journalNumber: string | null; journalStatus: string | null }[] };
const EVERY: Record<string, string> = { 1: 'Tiap bulan', 3: 'Tiap 3 bulan', 6: 'Tiap 6 bulan', 12: 'Tiap tahun' };

/** Jurnal yang sama tiap bulan, diposting sendiri pada tanggalnya. */
export function RecurringTab({ profile, book, bookSelect }: { profile: Profile; book: BookFilter; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const list = useResource<Recurring[]>(`/accounting/recurring-journals?book=${book}`);
  const [editing, setEditing] = useState<Recurring | 'new'>();
  const [open, setOpen] = useState<Recurring>();
  const write = can('accounting.journal');
  return <Card title="Jurnal berulang" subtitle="Untuk biaya tetap seperti bunga pinjaman atau akrual listrik. Dijurnal otomatis pada tanggalnya."
    actions={write && book !== 'ALL' && <button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Buat jurnal berulang</button>}>
    {bookSelect && <div className="list-filters">{bookSelect}</div>}
    <QueryState pending={list.isPending} error={list.error}>
      <DataTable rows={list.data ?? []} empty="Belum ada jurnal berulang" columns={[
        { label: 'Nama', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{[EVERY[row.everyMonths], row.autoReverse && 'dibalik tanggal 1 bulan berikutnya', profile.bookMode === 'SEPARATE' && bookLabel(row.book, profile)].filter(Boolean).join(' · ')}</p></> },
        { label: 'Jumlah', render: (row) => <>{rp(row.total)}{row.total > profile.manualApprovalAbove && <p className="text-xs text-muted">perlu disetujui tiap kali</p>}</> },
        { label: 'Berikutnya', render: (row) => row.isActive ? <>{fd(row.nextDate, true)}{row.endDate && <p className="text-xs text-muted">sampai {fd(row.endDate, true)}</p>}</> : '–' },
        { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Dijeda / selesai'}</Chip> },
        { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2"><button className="btn s" onClick={() => setOpen(row)}>Riwayat</button>{write && <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>}</div> },
      ]} />
    </QueryState>
    <Modal wide open={!!editing} title={editing === 'new' ? 'Jurnal berulang baru' : 'Ubah jurnal berulang'} onClose={() => setEditing(undefined)}>{editing && <RecurringForm key={editing === 'new' ? 'new' : editing.id} row={editing === 'new' ? undefined : editing} book={book} profile={profile} onDone={() => setEditing(undefined)} />}</Modal>
    <Modal open={!!open} title={open?.name} onClose={() => setOpen(undefined)}>{open && <History row={list.data?.find((item) => item.id === open.id) ?? open} today={profile.today} write={write} />}</Modal>
  </Card>;
}

function History({ row, today, write }: { row: Recurring; today: string; write: boolean }) {
  const toast = useToast();
  const run = useWrite((form: FormData) => post<{ journalNumber: string; status: string }>(`/accounting/recurring-journals/${row.id}/run`, { date: Text(form, 'date') }), ({ data }) => toast(`Jurnal ${data.journalNumber} ${data.status === 'PENDING_APPROVAL' ? 'menunggu persetujuan' : 'diposting'}`));
  return <div className="space-y-4">
    <DataTable rows={row.runs} empty="Belum pernah dijalankan" columns={[
      { label: 'Tanggal', render: (item) => fd(item.runDate, true) }, { label: 'Jurnal', render: (item) => <>{item.journalNumber ?? '–'}<p className="text-xs text-muted">{item.journalStatus && JOURNAL_STATUS[item.journalStatus]}</p></> },
      { label: 'Pembalik', render: (item) => (item.reverseOn ? (item.reversed ? 'Sudah dibalik' : fd(item.reverseOn, true)) : '–') },
    ]} />
    {write && row.isActive && <Form onSubmit={(form) => run.mutate(form)} pending={run.isPending} error={run.error} action="Jalankan sekarang">
      <p className="text-sm text-muted md:col-span-2">Pakai bila jurnal bulan ini perlu dicatat lebih awal dari tanggalnya.</p><label>Tanggal jurnal<input name="date" type="date" required max={today} defaultValue={today} /></label>
    </Form>}
  </div>;
}

let nextKey = 1;
const blank = (line?: Line) => ({ key: nextKey++, accountId: line?.accountId ?? '', debit: line?.debit ? String(line.debit) : '', credit: line?.credit ? String(line.credit) : '', propertyId: line?.propertyId ?? '', memo: line?.memo ?? '' });

function RecurringForm({ row, book, profile, onDone }: { row?: Recurring; book: BookFilter; profile: Profile; onDone: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const accounts = useAccounts();
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const [lines, setLines] = useState(() => (row ? row.lines.map(blank) : [blank(), blank()]));
  const set = (key: number, change: Partial<ReturnType<typeof blank>>) => setLines((rows) => rows.map((line) => (line.key === key ? { ...line, ...change } : line)));
  const debit = lines.reduce((sum, line) => sum + Number(line.debit), 0);
  const credit = lines.reduce((sum, line) => sum + Number(line.credit), 0);
  const save = useWrite((form: FormData) => {
    const body = { name: Text(form, 'name'), book: row?.book ?? (book === 'ALL' ? 'OPERATOR' : book), everyMonths: Number(Text(form, 'everyMonths')), nextDate: Text(form, 'nextDate'), endDate: Text(form, 'endDate') || null, autoReverse: form.has('autoReverse'), isActive: form.has('isActive'),
      lines: lines.filter((line) => line.accountId).map((line) => ({ accountId: line.accountId, debit: Number(line.debit), credit: Number(line.credit), propertyId: line.propertyId || null, memo: line.memo || undefined })) };
    return row ? api(`/accounting/recurring-journals/${row.id}`, { method: 'PUT', body: JSON.stringify(body) }) : post('/accounting/recurring-journals', body);
  }, () => { toast('Jurnal berulang disimpan'); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? accounts.error} action="Simpan" disabled={!debit || debit !== credit}>
    <label className="md:col-span-2">Nama<input name="name" required minLength={3} maxLength={120} defaultValue={row?.name} placeholder="Mis. Bunga pinjaman bank" /></label>
    <label>Diulang<select name="everyMonths" defaultValue={row?.everyMonths ?? 1}>{Object.entries(EVERY).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>Tanggal berikutnya<input name="nextDate" type="date" required min={profile.startDate ?? undefined} defaultValue={row?.nextDate ?? profile.today} /></label>
    <label>Berhenti setelah (opsional)<input name="endDate" type="date" defaultValue={row?.endDate ?? ''} /></label>
    <div className="space-y-2 self-end"><label className="flex items-center"><input type="checkbox" name="autoReverse" defaultChecked={row?.autoReverse ?? false} />Akrual: balik otomatis tanggal 1 bulan berikutnya</label>
      <label className="flex items-center"><input type="checkbox" name="isActive" defaultChecked={row?.isActive ?? true} />Aktif</label></div>
    <div className="space-y-2 md:col-span-2">
      <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th scope="col">Akun</th><th scope="col">Debit</th><th scope="col">Kredit</th><th scope="col">Properti</th><th scope="col"><span className="sr-only">Hapus</span></th></tr></thead>
        <tbody>{lines.map((line, i) => <tr key={line.key}>
          <td><select aria-label={`Akun baris ${i + 1}`} value={line.accountId} onChange={(event) => set(line.key, { accountId: event.target.value })}><option value="">Pilih akun</option>{accounts.data && <AccountOptions accounts={accounts.data} />}</select></td>
          <td><input aria-label={`Debit baris ${i + 1}`} type="number" min={0} value={line.debit} onChange={(event) => set(line.key, { debit: event.target.value, credit: event.target.value ? '' : line.credit })} /></td>
          <td><input aria-label={`Kredit baris ${i + 1}`} type="number" min={0} value={line.credit} onChange={(event) => set(line.key, { credit: event.target.value, debit: event.target.value ? '' : line.debit })} /></td>
          <td><select aria-label={`Properti baris ${i + 1}`} value={line.propertyId} onChange={(event) => set(line.key, { propertyId: event.target.value })}><option value="">–</option>{properties.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></td>
          <td><button type="button" className="btn s d" aria-label={`Hapus baris ${i + 1}`} disabled={lines.length <= 2} onClick={() => setLines(lines.filter((item) => item.key !== line.key))}><Trash2 size={15} aria-hidden /></button></td>
        </tr>)}</tbody>
        <tfoot><tr><th scope="row">Total</th><td><b>{rp(debit)}</b></td><td><b>{rp(credit)}</b></td><td colSpan={2}>{debit > 0 && debit === credit ? <Chip color="--grn">Seimbang</Chip> : <span className="text-sm text-muted">{debit || credit ? `Selisih ${rp(Math.abs(debit - credit))}` : 'Isi debit dan kredit'}</span>}</td></tr></tfoot></table></div>
      <button type="button" className="btn s" onClick={() => setLines([...lines, blank()])}><Plus size={15} aria-hidden />Tambah baris</button>
    </div>
  </Form>;
}
