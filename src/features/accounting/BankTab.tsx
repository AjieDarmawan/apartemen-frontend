'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { Facts } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { BankImport } from './BankImport';
import { AccountOptions, SOURCE_TYPES, useAccounts, type Profile } from './shared';

type Match = { journalLineId: string; entryId: string; number: string; date: string; memo: string; amount: number; created: boolean };
type Line = { id: string; lineDate: string; description: string; reference: string | null; amount: number; balance: number | null; auto: boolean; matches: Match[] };
type Journal = { id: string; entryId: string; number: string; date: string; memo: string; sourceType: string; amount: number };
type Statement = {
  status: { ledgerBalance: number; bankBalance: number | null; bankDate: string | null; lastDate: string | null; imported: number; openLines: number; openLinesSum: number; openJournals: number; openJournalsSum: number };
  lines: Line[]; journals: Journal[];
};
const Flow = ({ value }: { value: number }) => <b className="tabular-nums" style={{ color: value < 0 ? 'var(--red)' : 'var(--grn)' }}>{value < 0 ? '− ' : '+ '}{rp(Math.abs(value))}</b>;

/** Mutasi dari bank dicocokkan dengan jurnal rekeningnya, supaya saldo di buku sama dengan saldo di bank. */
export function BankTab({ profile }: { profile: Profile }) {
  const { can } = useAuth();
  const toast = useToast();
  const write = can('accounting.journal');
  const cash = useResource<{ accounts: { id: string; code: string; name: string; kind: string; isActive: boolean }[] }>('/accounting/cash-accounts');
  const accounts = (cash.data?.accounts ?? []).filter((row) => row.isActive && ['BANK', 'E_WALLET'].includes(row.kind));
  const [picked, setPicked] = useState('');
  const account = accounts.find((row) => row.id === picked) ?? accounts[0];
  const [range, setRange] = useState({ from: `${profile.today.slice(0, 7)}-01`, to: profile.today });
  const [all, setAll] = useState(false);
  const [importing, setImporting] = useState(false);
  const [working, setWorking] = useState<Line>();
  const [removing, setRemoving] = useState<Line>();
  const data = useResource<Statement>(`/accounting/bank-statements?cashAccountId=${account?.id}&from=${range.from}&to=${range.to}`, !!account && !!range.from && range.from <= range.to);
  const auto = useWrite(() => post<{ matched: number }>('/accounting/bank-statements/auto-match', { cashAccountId: account!.id }), ({ data: row }) => toast(row.matched ? `${row.matched} mutasi cocok` : 'Tidak ada pasangan baru yang pasti'));
  const unmatch = useWrite((line: Line) => post(`/accounting/bank-statements/${line.id}/unmatch`), () => toast('Pasangan dilepas'));
  const discard = useWrite((id: string) => post('/accounting/bank-statements/discard', { cashAccountId: account!.id, ids: [id] }), () => { toast('Mutasi dihapus'); setRemoving(undefined); });
  const d = data.data;
  const s = d?.status;
  // Saldo buku disesuaikan dengan semua yang belum cocok; sisanya berarti ada mutasi yang belum diimpor atau saldo awal yang berbeda.
  const unexplained = s && s.bankBalance !== null ? s.bankBalance - (s.ledgerBalance - s.openJournalsSum + s.openLinesSum) : null;
  const lines = (d?.lines ?? []).filter((row) => all || !row.matches.length);
  return <QueryState pending={cash.isPending} error={cash.error}>{!account ? <Card><p className="text-sm text-muted">Belum ada rekening bank yang aktif. Tambahkan di tab Kas & bank.</p></Card> : <div className="space-y-4">
    <Card title="Rekonsiliasi bank" subtitle="Cocokkan mutasi dari bank dengan jurnal rekeningnya. Lakukan tiap bulan sebelum tutup buku."
      actions={write && <><button className="btn s" disabled={auto.isPending} onClick={() => auto.mutate(undefined)}>Cocokkan otomatis</button><button className="btn p" onClick={() => setImporting(true)}><Upload size={16} aria-hidden />Impor mutasi</button></>}>
      <div className="list-filters">
        <label>Rekening<select value={account.id} onChange={(event) => setPicked(event.target.value)}>{accounts.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <label>Dari<input type="date" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} /></label><label>Sampai<input type="date" min={range.from} value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
        <label>Tampilkan<select value={all ? '1' : ''} onChange={(event) => setAll(!!event.target.value)}><option value="">Belum cocok</option><option value="1">Semua mutasi</option></select></label>
      </div>
      {Boolean(auto.error ?? unmatch.error) && <ErrorState error={auto.error ?? unmatch.error} />}
      {s && <Facts rows={[
        ['Saldo di buku', rp(s.ledgerBalance)], ['Saldo di bank', s.bankBalance === null ? 'Tidak ada di berkas' : <>{rp(s.bankBalance)} <span className="text-muted">per {fd(s.bankDate!, true)}</span></>],
        ['Mutasi belum cocok', `${s.openLines} (${rp(s.openLinesSum)})`], ['Jurnal belum cocok', `${s.openJournals} (${rp(s.openJournalsSum)})`],
        ['Selisih tak terjelaskan', unexplained === null ? '–' : unexplained === 0 ? <Chip key="ok" color="--grn">Tidak ada</Chip> : <b key="no" className="text-[var(--red)]">{rp(unexplained)}</b>],
      ]} />}
      {unexplained ? <p className="mt-2 text-sm text-muted">Biasanya karena ada mutasi yang belum diimpor, atau saldo awal rekening di buku berbeda dengan bank.</p> : null}
    </Card>
    <QueryState pending={data.isPending} error={data.error}>
      <Card title={all ? 'Mutasi bank' : 'Mutasi yang belum cocok'}>
        <DataTable rows={lines} empty={d?.lines.length ? 'Semua mutasi di rentang ini sudah cocok' : 'Belum ada mutasi yang diimpor untuk rentang ini'} columns={[
          { label: 'Tanggal', render: (row) => fd(row.lineDate, true) }, { label: 'Keterangan bank', render: (row) => <div className="max-w-md">{row.description || '–'}{row.reference && <p className="text-xs text-muted">{row.reference}</p>}</div> },
          { label: 'Jumlah', render: (row) => <Flow value={row.amount} /> },
          { label: 'Jurnal', render: (row) => row.matches.length ? <div className="max-w-sm">{row.matches.slice(0, 3).map((match) => <p key={match.journalLineId}><b>{match.number}</b> <span className="text-xs text-muted">{match.memo}</span></p>)}{row.matches.length > 3 && <p className="text-xs text-muted">dan {row.matches.length - 3} lagi</p>}{row.auto && <p className="text-xs text-muted">dicocokkan otomatis</p>}</div> : <Chip color="--amb">Belum cocok</Chip> },
          { label: 'Aksi', render: (row) => write && (row.matches.length ? <button className="btn s" disabled={unmatch.isPending} title={row.matches.some((match) => match.created) ? 'Jurnal yang dibuat dari mutasi ini ikut dibalik' : undefined} onClick={() => unmatch.mutate(row)}>Lepas</button>
            : <div className="flex flex-wrap gap-2"><button className="btn s p" onClick={() => setWorking(row)}>Cocokkan</button><button className="btn s d" onClick={() => setRemoving(row)}>Hapus</button></div>) },
        ]} />
      </Card>
      <Card title="Jurnal yang belum ada di mutasi" subtitle="Sudah dicatat di buku tetapi belum terlihat di bank, misalnya transfer yang belum masuk. Cek lagi bila sudah lebih dari beberapa hari.">
        <DataTable rows={d?.journals ?? []} empty="Semua jurnal di rentang ini sudah cocok" columns={[
          { label: 'Tanggal', render: (row) => fd(row.date, true) }, { label: 'Jurnal', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{SOURCE_TYPES[row.sourceType] ?? row.sourceType}</p></> }, { label: 'Keterangan', render: (row) => row.memo }, { label: 'Jumlah', render: (row) => <Flow value={row.amount} /> },
        ]} />
      </Card>
    </QueryState>
    {importing && <BankImport account={account} year={Number(range.to.slice(0, 4))} onClose={(next) => { setImporting(false); if (next) setRange(next); }} />}
    {working && <MatchDialog line={working} journals={d?.journals ?? []} onClose={() => setWorking(undefined)} />}
    <Modal open={!!removing} title="Hapus mutasi ini?" onClose={() => setRemoving(undefined)}>{removing && <Form onSubmit={() => discard.mutate(removing.id)} pending={discard.isPending} error={discard.error} action="Hapus mutasi"><p className="md:col-span-2">{fd(removing.lineDate, true)} · {removing.description} · <Flow value={removing.amount} />. Pakai ini hanya untuk mutasi yang salah impor.</p></Form>}</Modal>
  </div>}</QueryState>;
}

function MatchDialog({ line, journals, onClose }: { line: Line; journals: Journal[]; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  // Arah uang sama; yang nilainya paling dekat di atas.
  const options = journals.filter((row) => Math.sign(row.amount) === Math.sign(line.amount)).sort((a, b) => Math.abs(a.amount - line.amount) - Math.abs(b.amount - line.amount));
  const [mode, setMode] = useState<'match' | 'create'>(options.length ? 'match' : 'create');
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const accounts = useAccounts(mode === 'create');
  const properties = useResource<{ id: string; name: string }[]>('/properties', mode === 'create' && can('unit.view'));
  const total = journals.filter((row) => chosen.includes(row.id)).reduce((sum, row) => sum + row.amount, 0);
  const match = useWrite(() => post(`/accounting/bank-statements/${line.id}/match`, { journalLineIds: chosen }), () => { toast('Mutasi dicocokkan'); onClose(); });
  const create = useWrite((form: FormData) => post<{ number: string }>(`/accounting/bank-statements/${line.id}/create-entry`, { accountId: Text(form, 'accountId'), memo: Text(form, 'memo'), propertyId: Text(form, 'propertyId') || undefined }), ({ data }) => { toast(`Jurnal ${data.number} dibuat dan dicocokkan`); onClose(); });
  const shown = options.filter((row) => !search || `${row.number} ${row.memo}`.toLowerCase().includes(search.toLowerCase()));
  return <Modal wide open title="Cocokkan mutasi" description={`${fd(line.lineDate, true)} · ${line.description}`} onClose={onClose}>
    <p className="mb-3">Jumlah <Flow value={line.amount} /></p>
    <div className="tabs mb-4" role="tablist" aria-label="Cara mencocokkan">{([['match', 'Pilih jurnal'], ['create', 'Buat jurnal baru']] as const).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={mode === value} className={mode === value ? 'on' : ''} onClick={() => setMode(value)}>{label}</button>)}</div>
    {mode === 'match' ? <div className="space-y-3">
      <div className="list-filters"><label>Cari<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nomor atau keterangan" /></label></div>
      <p className="text-sm text-muted">Pilih lebih dari satu bila bank menyetorkan beberapa pembayaran sekaligus. Jumlahnya harus sama persis. Bila jurnalnya tidak ada, lebarkan rentang tanggal.</p>
      <DataTable rows={shown.slice(0, 50)} empty="Tidak ada jurnal yang cocok arahnya di rentang ini" columns={[
        { label: 'Pilih', render: (row) => <input type="checkbox" aria-label={`Pilih ${row.number}`} checked={chosen.includes(row.id)} onChange={(event) => setChosen(event.target.checked ? [...chosen, row.id] : chosen.filter((id) => id !== row.id))} /> },
        { label: 'Jurnal', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{fd(row.date, true)} · {row.memo}</p></> }, { label: 'Jumlah', render: (row) => <Flow value={row.amount} /> },
      ]} />
      {Boolean(match.error) && <ErrorState error={match.error} />}
      <div className="flex flex-wrap items-center justify-end gap-3"><span>Terpilih <b className="tabular-nums">{rp(Math.abs(total))}</b>{chosen.length > 0 && total !== line.amount && <span className="text-[var(--red)]"> · selisih {rp(Math.abs(line.amount - total))}</span>}</span>
        <button className="btn p" disabled={!chosen.length || total !== line.amount || match.isPending} onClick={() => match.mutate(undefined)}>Cocokkan</button></div>
    </div> : <Form onSubmit={(form) => create.mutate(form)} pending={create.isPending} error={create.error ?? accounts.error} action="Buat jurnal & cocokkan">
      <p className="text-sm text-muted md:col-span-2">Untuk biaya admin, bunga, atau mutasi lain yang belum dicatat. Pembayaran penyewa dan tagihan vendor tetap dicatat dari menunya masing-masing.</p>
      <label className="md:col-span-2">Akun lawan<select name="accountId" required defaultValue=""><option value="" disabled>{accounts.isPending ? 'Memuat…' : 'Pilih akun'}</option>{accounts.data && <AccountOptions accounts={accounts.data} />}</select></label>
      <label className="md:col-span-2">Keterangan<input name="memo" required minLength={3} maxLength={300} defaultValue={line.description} /></label>
      <label>Properti (opsional)<select name="propertyId" defaultValue=""><option value="">–</option>{properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    </Form>}
  </Modal>;
}
