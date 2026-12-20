'use client';

import { Fragment, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, ErrorState, PageHeader, useToast } from '@/components/ui';
import { DataTable, QueryState, useList, useResource, useWrite } from '@/components/Workspace';
import { ExportButtons } from '@/features/accounting/ExportButtons';
import { amount, bookLabel, useBook, useProfile, type Book, type BookFilter, type Profile } from '@/features/accounting/shared';
import { Decide, onDay, ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { todayIn } from '@/lib/period';
import { AdjustDialog, type AdjustTarget } from './AdjustDialog';

const TABS = [['', 'Umur piutang'], ['nota', 'Nota kredit & penghapusan'], ['cadangan', 'Cadangan piutang']] as const;

/** Menu Piutang: siapa yang belum bayar, pengurangan tagihan, dan cadangan kerugian. */
export function ReceivablesPage() {
  const router = useRouter();
  const { user, can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const profile = useProfile();
  const tabs = TABS.filter(([value]) => value !== 'cadangan' || can('accounting.view'));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  const { book, select } = useBook(profile.data, tab === '');
  const today = todayIn(user?.company?.timezone);
  return <>
    <PageHeader title="Piutang" subtitle="Tagihan sewa dan iuran yang belum dibayar, pengurangan tagihan, dan cadangan kerugiannya." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan piutang">{tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
      onClick={() => router.replace(value ? `/piutang?tab=${value}` : '/piutang', { scroll: false })}>{label}</button>)}</div>
    {tab === 'nota' ? <NotesTab /> : <QueryState pending={profile.isLoading} error={profile.error}>
      {tab === 'cadangan' ? (profile.data?.active ? <AllowanceTab key={book} profile={profile.data} book={(book === 'ALL' ? 'OPERATOR' : book) as Book} select={select} today={today} /> : <Card><p className="text-sm text-muted">Cadangan dihitung setelah akuntansi diaktifkan.</p></Card>)
        : <AgingTab profile={profile.data} book={book} select={select} today={today} />}
    </QueryState>}
  </>;
}

const BUCKETS = [['current', 'Belum jatuh tempo'], ['d30', '1–30 hari'], ['d60', '31–60 hari'], ['d90', '61–90 hari'], ['over90', 'Lebih dari 90 hari']] as const;
type Buckets = Record<(typeof BUCKETS)[number][0] | 'total', number>;
type Party = Buckets & { id: string; source: 'RENT' | 'BUILDING'; name: string; phone: string | null; invoices: { id: string; number: string; unit: string; dueDate: string; late: number; amount: number }[] };

function AgingTab({ profile, book, select, today }: { profile?: Profile; book: BookFilter; select: ReactNode; today: string }) {
  const { can } = useAuth();
  const [asOf, setAsOf] = useState(today);
  const report = useResource<{ rows: Party[]; totals: Buckets; allowance: number }>(`/accounting/reports/ar-aging?${new URLSearchParams({ asOf, book })}`, !!asOf);
  const [open, setOpen] = useState<string>();
  const [adjusting, setAdjusting] = useState<AdjustTarget>();
  const d = report.data;
  const keys = [...BUCKETS.map(([key]) => key), 'total'] as const;
  return <Card title="Umur piutang" subtitle="Sisa tagihan per penyewa dan pemilik unit menurut lamanya lewat jatuh tempo. Deposit tidak termasuk."
    actions={<ExportButtons name={`umur-piutang-${asOf}`} title="Umur piutang" subtitle={`${bookLabel(book, profile)} · per ${fd(asOf || today, true)}`} head={['Nama', 'Jenis', ...BUCKETS.map(([, label]) => label), 'Total']}
      rows={d && [...d.rows.map((row) => [row.name, row.source === 'RENT' ? 'Sewa' : 'Iuran', ...keys.map((key) => row[key])]), ['Total', '', ...keys.map((key) => d.totals[key])]]} />}>
    <div className="list-filters"><label>Per tanggal<input type="date" max={today} value={asOf} onChange={(event) => setAsOf(event.target.value)} /></label>{select}</div>
    <QueryState pending={report.isPending} error={report.error}>{d && (d.rows.length ? <>
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr><th scope="col">Nama</th>{BUCKETS.map(([key, label]) => <th key={key} scope="col" className="text-right">{label}</th>)}<th scope="col" className="text-right">Total</th></tr></thead>
        <tbody>{d.rows.map((row) => <Fragment key={row.id}>
          <tr>
            <td><button type="button" className="text-left font-bold underline-offset-2 hover:underline" aria-expanded={open === row.id} onClick={() => setOpen(open === row.id ? undefined : row.id)}>{row.name}</button>
              <p className="text-xs text-muted">{row.source === 'RENT' ? 'Sewa' : 'Iuran'} · {row.invoices.length} tagihan{row.phone && <> · <PhoneLink phone={row.phone} /></>}</p></td>
            {keys.map((key) => <td key={key} className="text-right tabular-nums">{key === 'total' ? <b>{amount(row[key])}</b> : amount(row[key])}</td>)}
          </tr>
          {open === row.id && <tr><td colSpan={7}><DataTable rows={row.invoices} columns={[
            { label: 'Tagihan', render: (item) => <><b>{item.number}</b><p className="text-xs text-muted">Unit {item.unit}</p></> }, { label: 'Jatuh tempo', render: (item) => <>{fd(item.dueDate, true)}{item.late > 0 && <p className="text-xs text-[var(--red)]">lewat {item.late} hari</p>}</> },
            { label: 'Sisa', render: (item) => <span className="tabular-nums">{rp(item.amount)}</span> },
            { label: 'Aksi', render: (item) => can('ar.adjust') && asOf === today && <button className="btn s" onClick={() => setAdjusting({ id: item.id, number: item.number, source: row.source, remaining: item.amount })}>Kurangi tagihan</button> },
          ]} /></td></tr>}
        </Fragment>)}</tbody>
        <tfoot><tr><th scope="row">Total</th>{keys.map((key) => <td key={key} className="text-right tabular-nums"><b>{amount(d.totals[key])}</b></td>)}</tr></tfoot>
      </table></div>
      {d.allowance > 0 && <p className="mt-3 text-sm text-muted">Cadangan kerugian piutang di buku besar {rp(d.allowance)}; perkiraan yang tertagih {rp(d.totals.total - d.allowance)}.</p>}
    </> : <p className="text-sm text-muted">Tidak ada tagihan yang belum dibayar per tanggal ini.</p>)}</QueryState>
    {adjusting && <AdjustDialog target={adjusting} onClose={() => setAdjusting(undefined)} />}
  </Card>;
}

type Note = {
  id: string; number: string; kind: string; amount: number; reason: string; status: string; postedOn: string | null; createdAt: string; createdBy: string; createdByName: string | null; decidedByName: string | null; decisionNote: string | null; voidReason: string | null;
  invoiceNumber: string; invoiceType: string; partner: string; unitNumber: string | null; bookingId: string | null; bookingCode: string | null;
};
const NOTE_KIND: Record<string, string> = { CREDIT_NOTE: 'Nota kredit', WRITE_OFF: 'Penghapusan piutang' };
const NOTE_STATUS: Record<string, string> = { PENDING_APPROVAL: 'Menunggu persetujuan', POSTED: 'Berlaku', REJECTED: 'Ditolak', VOIDED: 'Dibatalkan' };
const NOTE_COLOR: Record<string, string> = { PENDING_APPROVAL: '--amb', POSTED: '--grn', REJECTED: '--red', VOIDED: '--gry' };

function NotesTab() {
  const { user, can } = useAuth();
  const filters = useFilters({}, 'kind');
  const list = useList<Note>(`/receivable-adjustments?${filters.params}`);
  const [ask, setAsk] = useState<Ask>();
  return <Card title="Nota kredit & penghapusan piutang" subtitle="Nota kredit dibuat dari tab Umur piutang, atau dari tagihannya. Penghapusan piutang berlaku setelah disetujui orang lain.">
    <ListFilters filters={filters} search="Nomor, alasan, tagihan, atau nama" status={NOTE_STATUS} kind={{ label: 'Jenis', options: NOTE_KIND }} period={false} />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada nota" columns={[
        { label: 'Nota', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{NOTE_KIND[row.kind]} · {row.postedOn ? fd(row.postedOn, true) : onDay(row.createdAt)}</p></> },
        { label: 'Tagihan', render: (row) => <>{row.bookingId ? <Link href={`/booking/${row.bookingId}`} className="underline-offset-2 hover:underline">{row.invoiceNumber}</Link> : row.invoiceNumber}<p className="text-xs text-muted">{[row.partner, row.unitNumber && `unit ${row.unitNumber}`, row.bookingCode].filter(Boolean).join(' · ')}</p></> },
        { label: 'Jumlah', render: (row) => <b className={`tabular-nums ${row.status === 'VOIDED' ? 'line-through' : ''}`}>{rp(row.amount)}</b> },
        { label: 'Alasan', render: (row) => <div className="max-w-sm">{row.reason}<p className="text-xs text-muted">{row.createdByName}{row.decidedByName && ` · diputuskan ${row.decidedByName}`}</p>{(row.decisionNote ?? row.voidReason) && <p className="text-xs text-muted">{NOTE_STATUS[row.status]}: {row.decisionNote ?? row.voidReason}</p>}</div> },
        { label: 'Status', render: (row) => <Chip color={NOTE_COLOR[row.status]!}>{NOTE_STATUS[row.status]}</Chip> },
        { label: 'Aksi', render: (row) => row.status === 'PENDING_APPROVAL' && can('ar.writeoff') ? (row.createdBy === user?.id ? <span className="text-sm text-muted">Menunggu orang lain</span> : <Decide path={`/receivable-adjustments/${row.id}/decide`} />)
          : row.status === 'POSTED' && can('ar.adjust') && <button className="btn s d" onClick={() => setAsk({ path: `/receivable-adjustments/${row.id}/void`, title: `Batalkan ${row.number}`, text: 'Sisa tagihannya terbuka lagi dan jurnalnya dibalik.', action: 'Batalkan nota', done: 'Nota dibatalkan' })}>Batalkan</button> },
      ]} />{list.pages}
    </QueryState>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </Card>;
}

type Allowance = { buckets: { key: string; amount: number; pct: number; required: number }[]; required: number; existing: number; adjustment: number; posted: boolean; runs: { id: string; runDate: string; required: number; adjustment: number; status: string; journalNumber: string | null }[] };

function AllowanceTab({ profile, book, select, today }: { profile: Profile; book: Book; select: ReactNode; today: string }) {
  const { can } = useAuth();
  const toast = useToast();
  // Bawaan: akhir bulan lalu, karena cadangan biasanya dibuat saat tutup buku.
  const [date, setDate] = useState(() => { const at = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); at.setUTCDate(0); const end = at.toISOString().slice(0, 10); return profile.startDate && end < profile.startDate ? today : end; });
  const data = useResource<Allowance>(`/accounting/allowance?date=${date}&book=${book}`, !!date);
  const save = useWrite(() => post<{ journalNumber: string }>('/accounting/allowance', { book, date }), ({ data: row }) => toast(`Cadangan dijurnal sebagai ${row.journalNumber}`));
  const undo = useWrite((id: string) => post(`/accounting/allowance/${id}/reverse`), () => toast('Cadangan dibatalkan'));
  const d = data.data;
  const lastRun = d?.runs.find((run) => run.status === 'POSTED')?.id;
  return <Card title="Cadangan kerugian piutang" subtitle="Perkiraan piutang yang tidak akan tertagih, dihitung dari umurnya. Jurnalkan saat tutup buku.">
    <div className="list-filters"><label>Per tanggal<input type="date" max={today} min={profile.startDate ?? undefined} value={date} onChange={(event) => { setDate(event.target.value); save.reset(); }} /></label>{select}</div>
    <QueryState pending={data.isPending} error={data.error}>{d && <div className="space-y-5">
      <DataTable rows={d.buckets.map((row) => ({ ...row, id: row.key }))} columns={[
        { label: 'Umur', render: (row) => BUCKETS.find(([key]) => key === row.key)![1] }, { label: 'Piutang', render: (row) => <span className="tabular-nums">{amount(row.amount)}</span> },
        { label: 'Persen', render: (row) => `${row.pct.toLocaleString('id-ID')}%` }, { label: 'Cadangan', render: (row) => <span className="tabular-nums">{amount(row.required)}</span> },
      ]} />
      <div className="flex flex-wrap items-center gap-3">
        <p>Seharusnya <b className="tabular-nums">{rp(d.required)}</b>, sudah ada {rp(d.existing)}. Penyesuaian <b className="tabular-nums">{d.adjustment ? rp(d.adjustment) : 'tidak perlu'}</b>.</p>{d.posted && <Chip color="--grn">Sudah dijurnal</Chip>}
        {can('accounting.journal') && d.adjustment !== 0 && <button className="btn p ml-auto" disabled={save.isPending} onClick={() => save.mutate(undefined)}>{d.posted ? 'Hitung ulang & jurnal' : 'Jurnalkan'}</button>}
      </div>
      <p className="text-sm text-muted">Iuran dana cadangan tidak dihitung karena bukan pendapatan pengelola.{can('accounting.settings') && <> Persennya diatur di <Link href="/akuntansi?tab=pajak" className="underline">Akuntansi › Pajak & cadangan</Link>.</>}</p>
      {Boolean(save.error ?? undo.error) && <ErrorState error={save.error ?? undo.error} />}
      {d.runs.length > 0 && <section><h3 className="mb-2 font-bold">Riwayat</h3><DataTable rows={d.runs} columns={[
        { label: 'Tanggal', render: (row) => <>{fd(row.runDate, true)}<p className="text-xs text-muted">{row.journalNumber}</p></> }, { label: 'Cadangan', render: (row) => <span className="tabular-nums">{amount(row.required)}</span> }, { label: 'Penyesuaian', render: (row) => <span className="tabular-nums">{amount(row.adjustment)}</span> },
        { label: 'Status', render: (row) => <Chip color={row.status === 'POSTED' ? '--grn' : '--gry'}>{row.status === 'POSTED' ? 'Dijurnal' : 'Dibatalkan'}</Chip> },
        { label: 'Aksi', render: (row) => row.id === lastRun && can('accounting.journal') && <button className="btn s d" disabled={undo.isPending} onClick={() => undo.mutate(row.id)}>Batalkan</button> },
      ]} /></section>}
    </div>}</QueryState>
  </Card>;
}
