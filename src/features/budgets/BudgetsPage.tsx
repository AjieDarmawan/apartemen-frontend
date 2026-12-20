'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { ExportButtons } from '@/features/accounting/ExportButtons';
import { ACCOUNT_TYPES, amount, bookLabel, NotActive, useAccounts, useBook, useProfile, type Account, type BookFilter, type Profile } from '@/features/accounting/shared';
import { ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';

type Budget = { id: string; name: string; fiscalYear: number; book: string; propertyId: string | null; propertyName: string | null; status: string; income: number; cost: number; createdBy: string; updatedBy: string };
type BudgetDetail = Budget & { lines: { accountId: string; months: number[] }[]; users: Record<string, string> };
const STATUS: Record<string, string> = { DRAFT: 'Draf', APPROVED: 'Berlaku', LOCKED: 'Dikunci' };
const COLOR: Record<string, string> = { DRAFT: '--amb', APPROVED: '--grn', LOCKED: '--gry' };
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toLocaleDateString('id-ID', { month: 'short', timeZone: 'UTC' }));
const TYPES = ['REVENUE', 'COGS', 'EXPENSE', 'OTHER_INCOME', 'OTHER_EXPENSE'];
const INCOME = ['REVENUE', 'OTHER_INCOME'];
const total = (months: number[]) => months.reduce((sum, value) => sum + value, 0);

/** Menu Anggaran: rencana pendapatan dan beban per akun per bulan. */
export function BudgetsPage() {
  const { can } = useAuth();
  const profile = useProfile();
  const { book, select } = useBook(profile.data, true);
  const list = useResource<Budget[]>(`/accounting/budgets?book=${book}`, !!profile.data?.active);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string>();
  const writable = can('budget.manage') && book !== 'ALL';
  return <>
    <PageHeader title="Anggaran" subtitle="Rencana pendapatan dan beban setahun, dibandingkan dengan realisasinya."
      actions={profile.data?.active && <><Link className="btn" href="/laporan-keuangan?tab=anggaran">Lihat realisasi</Link>{writable && <button className="btn p" onClick={() => setAdding(true)}><Plus size={17} aria-hidden />Susun anggaran</button>}</>} />
    <QueryState pending={profile.isPending} error={profile.error}>{profile.data && (!profile.data.active ? <NotActive canSetup={can('accounting.settings')} /> : <Card>
      {select && <div className="list-filters">{select}</div>}
      <QueryState pending={list.isPending} error={list.error}>
        <DataTable rows={list.data ?? []} empty="Belum ada anggaran" columns={[
          { label: 'Anggaran', render: (row) => <><button type="button" className="text-left font-bold underline-offset-2 hover:underline" onClick={() => setOpen(row.id)}>{row.name}</button><p className="text-xs text-muted">{[row.fiscalYear, row.propertyName ?? 'Semua properti', profile.data!.bookMode === 'SEPARATE' && bookLabel(row.book, profile.data!)].filter(Boolean).join(' · ')}</p></> },
          { label: 'Pendapatan', render: (row) => <span className="tabular-nums">{rp(row.income)}</span> }, { label: 'Beban', render: (row) => <span className="tabular-nums">{rp(row.cost)}</span> }, { label: 'Laba', render: (row) => <b className="tabular-nums">{rp(row.income - row.cost)}</b> },
          { label: 'Status', render: (row) => <Chip color={COLOR[row.status]!}>{STATUS[row.status]}</Chip> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row.id)}>{row.status === 'DRAFT' && can('budget.manage') ? 'Isi anggaran' : 'Lihat'}</button> },
        ]} />
      </QueryState>
    </Card>)}</QueryState>
    <Modal open={adding} title="Susun anggaran" onClose={() => setAdding(false)}>{adding && <NewForm profile={profile.data!} book={book} onDone={(id) => { setAdding(false); setOpen(id); }} />}</Modal>
    {open && <BudgetDialog key={open} id={open} profile={profile.data!} onClose={() => setOpen(undefined)} />}
  </>;
}

function NewForm({ profile, book, onDone }: { profile: Profile; book: BookFilter; onDone: (id: string) => void }) {
  const { can } = useAuth();
  const thisYear = Number(profile.today.slice(0, 4));
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const [year, setYear] = useState(thisYear + (Number(profile.today.slice(5, 7)) >= 10 ? 1 : 0));
  const [copy, setCopy] = useState(false);
  const save = useWrite((form: FormData) => post<{ id: string }>('/accounting/budgets', { fiscalYear: year, name: Text(form, 'name'), propertyId: Text(form, 'propertyId') || null, book: book === 'ALL' ? undefined : book, ...(copy && { copyYear: NumberField(form, 'copyYear'), copyPct: NumberField(form, 'copyPct') }) }), ({ data }) => onDone(data.id));
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Lanjut isi angka">
    <label>Tahun<input type="number" required min={2000} max={2100} value={year} onChange={(event) => setYear(Number(event.target.value))} /></label>
    <label>Properti<select name="propertyId" defaultValue=""><option value="">Semua properti (perusahaan)</option>{properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <label className="md:col-span-2">Nama<input key={year} name="name" required minLength={3} maxLength={120} defaultValue={`Anggaran ${year}`} /></label>
    <label className="flex items-center md:col-span-2"><input type="checkbox" checked={copy} onChange={(event) => setCopy(event.target.checked)} />Mulai dari realisasi tahun sebelumnya</label>
    {copy && <><label>Realisasi tahun<input name="copyYear" type="number" required min={2000} max={2100} defaultValue={year - 1} /></label><label>Naikkan (%)<input name="copyPct" type="number" required min={-100} max={1000} step={0.1} defaultValue={5} /></label></>}
  </Form>;
}

function BudgetDialog({ id, profile, onClose }: { id: string; profile: Profile; onClose: () => void }) {
  const detail = useResource<BudgetDetail>(`/accounting/budgets/${id}`);
  const accounts = useAccounts();
  const d = detail.data;
  return <Modal wide open title={d?.name ?? 'Anggaran'} description={d && [d.fiscalYear, profile.bookMode === 'SEPARATE' && bookLabel(d.book, profile)].filter(Boolean).join(' · ')} onClose={onClose}>
    <QueryState pending={detail.isPending || accounts.isPending} error={detail.error ?? accounts.error}>{d && accounts.data && <Grid key={`${d.status}:${JSON.stringify(d.lines)}`} budget={d} accounts={accounts.data} />}</QueryState>
  </Modal>;
}

function Grid({ budget, accounts }: { budget: BudgetDetail; accounts: Account[] }) {
  const { user, can } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(budget.name);
  const [lines, setLines] = useState(() => new Map(budget.lines.map((line) => [line.accountId, line.months])));
  const [dirty, setDirty] = useState(false);
  const [ask, setAsk] = useState<Ask>();
  const edit = budget.status === 'DRAFT' && can('budget.manage');
  const change = (accountId: string, months?: number[]) => { const next = new Map(lines); if (months) next.set(accountId, months); else next.delete(accountId); setLines(next); setDirty(true); };
  const save = useWrite(() => api(`/accounting/budgets/${budget.id}`, { method: 'PUT', body: JSON.stringify({ name, lines: [...lines].map(([accountId, months]) => ({ accountId, months })) }) }), () => { setDirty(false); toast('Anggaran disimpan'); });
  const act = useWrite((action: string) => post(`/accounting/budgets/${budget.id}/${action}`), () => toast('Anggaran diperbarui'));
  const usable = accounts.filter((row) => row.isPostable && TYPES.includes(row.type));
  const groups = TYPES.map((type) => ({ type, title: ACCOUNT_TYPES[type]!, rows: usable.filter((row) => row.type === type && lines.has(row.id)) })).filter((group) => group.rows.length);
  const free = usable.filter((row) => row.isActive && !lines.has(row.id));
  const sums = (rows: Account[], sign = (_row: Account) => 1) => MONTHS.map((_, i) => rows.reduce((sum, row) => sum + lines.get(row.id)![i]! * sign(row), 0));
  const net = sums(groups.flatMap((group) => group.rows), (row) => (INCOME.includes(row.type) ? 1 : -1));
  const mine = [budget.createdBy, budget.updatedBy].includes(user?.id ?? '');
  const cells = (months: number[]) => <>{months.map((value, i) => <td key={i} className="text-right tabular-nums">{amount(value)}</td>)}<td className="text-right tabular-nums"><b>{amount(total(months))}</b></td></>;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      {edit ? <label className="grow">Nama<input value={name} maxLength={120} onChange={(event) => { setName(event.target.value); setDirty(true); }} /></label> : <p className="grow text-sm text-muted">{budget.propertyId ? 'Satu properti' : 'Semua properti'}</p>}
      <Chip color={COLOR[budget.status]!}>{STATUS[budget.status]}</Chip>
      <ExportButtons name={`anggaran-${budget.fiscalYear}`} title={budget.name} subtitle={`Tahun ${budget.fiscalYear}`} head={['Kode', 'Akun', ...MONTHS, 'Setahun']}
        rows={[...groups.flatMap((group) => [[group.title], ...group.rows.map((row) => [row.code, row.name, ...lines.get(row.id)!, total(lines.get(row.id)!)]), ['', `Total ${group.title.toLowerCase()}`, ...sums(group.rows), total(sums(group.rows))]]), ['', 'Laba', ...net, total(net)]]} />
    </div>
    {edit && <div className="list-filters"><label>Tambah akun<select value="" onChange={(event) => change(event.target.value, Array<number>(12).fill(0))}><option value="">Pilih akun…</option>{TYPES.map((type) => <optgroup key={type} label={ACCOUNT_TYPES[type]}>{free.filter((row) => row.type === type).map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</optgroup>)}</select></label></div>}
    {edit && lines.size > 0 && <p className="text-sm text-muted">Isi kolom Setahun (paling kanan) untuk membagi rata ke 12 bulan, atau isi per bulan.</p>}
    <div className="overflow-x-auto"><table className="budget-grid w-full text-left">
      <thead><tr><th scope="col">Akun</th>{MONTHS.map((month) => <th key={month} scope="col" className="text-right">{month}</th>)}<th scope="col" className="text-right">Setahun</th>{edit && <th scope="col"><span className="sr-only">Hapus</span></th>}</tr></thead>
      {groups.map((group) => <tbody key={group.type}>
        <tr><th scope="rowgroup" colSpan={edit ? 15 : 14}>{group.title}</th></tr>
        {group.rows.map((row) => { const months = lines.get(row.id)!; return <tr key={row.id}><td>{row.code} · {row.name}</td>{edit ? <>
          {months.map((value, i) => <td key={i}><input type="number" step={1} aria-label={`${row.name} ${MONTHS[i]}`} value={value || ''} onChange={(event) => change(row.id, months.map((old, m) => (m === i ? Math.round(Number(event.target.value)) : old)))} /></td>)}
          <td><input type="number" step={1} aria-label={`${row.name} setahun`} value={total(months) || ''} onChange={(event) => { const all = Math.round(Number(event.target.value)); const each = Math.trunc(all / 12); change(row.id, months.map((_, i) => (i === 11 ? all - each * 11 : each))); }} /></td>
          <td><button type="button" className="btn s d" aria-label={`Hapus ${row.name}`} onClick={() => change(row.id)}>×</button></td></> : cells(months)}</tr>; })}
        <tr><th scope="row">Total</th>{cells(sums(group.rows))}{edit && <td />}</tr>
      </tbody>)}
      <tbody>{groups.length ? <tr className="bg-[var(--soft)]"><th scope="row">Laba</th>{cells(net)}{edit && <td />}</tr> : <tr><td colSpan={15} className="text-sm text-muted">Belum ada akun. Pilih lewat Tambah akun.</td></tr>}</tbody>
    </table></div>
    {Boolean(save.error ?? act.error) && <ErrorState error={save.error ?? act.error} />}
    <div className="flex flex-wrap items-center justify-end gap-2">
      {edit && <><button className="btn p" disabled={!dirty || save.isPending} aria-busy={save.isPending} onClick={() => save.mutate(undefined)}>Simpan</button>
        <button className="btn" disabled={dirty || !budget.lines.length || act.isPending} onClick={() => act.mutate('submit')}>Minta persetujuan</button></>}
      {budget.status === 'DRAFT' && can('budget.approve') && (mine ? <span className="text-sm text-muted">Harus disetujui orang lain</span> : <button className="btn p" disabled={dirty || !budget.lines.length || act.isPending} onClick={() => act.mutate('approve')}>Setujui</button>)}
      {budget.status === 'APPROVED' && can('budget.approve') && <><button className="btn" onClick={() => setAsk({ path: `/accounting/budgets/${budget.id}/reopen`, title: 'Buka kembali anggaran', text: 'Anggaran kembali jadi draf dan harus disetujui lagi setelah diubah.', action: 'Buka kembali', done: 'Anggaran dibuka kembali' })}>Buka kembali</button>
        <button className="btn d" disabled={act.isPending} title="Anggaran yang dikunci tidak bisa diubah lagi" onClick={() => act.mutate('lock')}>Kunci</button></>}
    </div>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </div>;
}
