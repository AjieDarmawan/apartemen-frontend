'use client';

import { useState } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { bookLabel, type Book, type Profile } from './shared';

export const CASH_KINDS: Record<string, string> = { CASH: 'Kas', PETTY_CASH: 'Kas kecil', BANK: 'Bank', E_WALLET: 'Dompet digital' };
const PURPOSES: Record<string, string> = {
  DEPOSIT_SHIFT: 'Setor kas', PETTY_REPLENISH: 'Isi ulang kas kecil', SINKING_FUND: 'Dana cadangan', INTERBOOK_SETTLEMENT: 'Penyelesaian antar-buku', OTHER: 'Pindah rekening',
};
type Cash = {
  id: string; code: string; name: string; kind: string; book: Book; bankName: string | null; accountNo: string | null; accountHolder: string | null; propertyId: string | null;
  imprestAmount: number | null; custodianUserId: string | null; custodianName: string | null; isActive: boolean; systemKey: string | null; balance: number; used: boolean;
};
type CashData = { accounts: Cash[]; interbook: { book: Book; receivable: number; payable: number }[] };
type Transfer = {
  id: string; number: string; transferDate: string; fromName: string; toName: string; amount: number; fee: number; purpose: string; reference: string | null; notes: string | null;
  status: string; voidReason: string | null; createdByName: string | null; voidedByName: string | null;
};
type Draft = { fromId: string; toId: string; amount: string };

/** Rekening kas & bank, transfer antar rekening, isi ulang kas kecil, dan saldo antar-buku. */
export function CashTab({ profile }: { profile: Profile }) {
  const { can } = useAuth();
  const toast = useToast();
  const cash = useResource<CashData>('/accounting/cash-accounts');
  const accounts = cash.data?.accounts ?? [];
  const separate = profile.bookMode === 'SEPARATE';
  const [editing, setEditing] = useState<Cash | 'new'>();
  const [draft, setDraft] = useState<Draft>();
  const toggle = useWrite((row: Cash) => patch(`/accounting/cash-accounts/${row.id}`, { isActive: !row.isActive }), () => toast('Status rekening disimpan'));
  const fund = useResource<{ now: number; uncollected: number; reserve: number; transfer: number }>(`/accounting/reports/sinking-fund?from=${profile.today.slice(0, 7)}-01&to=${profile.today}`);
  const reserve = accounts.find((row) => row.systemKey === 'BANK_RESERVE' && row.isActive);
  const move = can('accounting.journal');
  const room = (row: Cash) => Math.max(0, (row.imprestAmount ?? 0) - row.balance);
  const bank = (book: Book) => accounts.find((row) => row.isActive && row.kind === 'BANK' && row.systemKey !== 'BANK_RESERVE' && row.book === book)?.id ?? '';
  return <div className="space-y-4">
    {move && reserve && !!fund.data?.transfer && <div className="note flex flex-wrap items-center gap-3"><span>Dana cadangan (sinking fund) {rp(fund.data.now - fund.data.uncollected)} sudah diterima, tetapi baru {rp(fund.data.reserve)} ada di {reserve.name}.</span>
      <button className="btn s" onClick={() => setDraft({ fromId: bank(reserve.book), toId: reserve.id, amount: String(fund.data!.transfer) })}>Pindahkan {rp(fund.data.transfer)}</button></div>}
    <Card title="Rekening kas & bank" subtitle="Saldo menurut pembukuan. Cocokkan dengan uang di laci dan rekening koran."
      actions={<div className="flex flex-wrap gap-2">
        {move && <button className="btn p" onClick={() => setDraft({ fromId: '', toId: '', amount: '' })}><ArrowLeftRight size={17} aria-hidden />Transfer</button>}
        {can('accounting.settings') && <button className="btn s" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Tambah rekening</button>}
      </div>}>
      {Boolean(toggle.error) && <p role="alert" className="mb-2 text-sm text-[var(--red)]">{(toggle.error as Error).message}</p>}
      <QueryState pending={cash.isPending} error={cash.error}>
        <DataTable rows={accounts} empty="Belum ada rekening" columns={[
          { label: 'Rekening', render: (row) => <>{row.name}<p className="text-xs text-muted">{[row.code, CASH_KINDS[row.kind], separate && bookLabel(row.book, profile), row.systemKey === 'BANK_RESERVE' && 'khusus dana cadangan'].filter(Boolean).join(' · ')}</p></> },
          { label: 'Detail', render: (row) => <span className="text-sm">{row.kind === 'PETTY_CASH'
            ? [row.imprestAmount ? `Plafon ${rp(row.imprestAmount)}` : 'Plafon belum diisi', row.custodianName && `pemegang ${row.custodianName}`].filter(Boolean).join(' · ')
            : [row.bankName, row.accountNo, row.accountHolder && `a.n. ${row.accountHolder}`].filter(Boolean).join(' · ') || '–'}</span> },
          { label: 'Saldo', render: (row) => <b className={`tabular-nums ${row.balance < 0 ? 'text-[var(--red)]' : ''}`}>{rp(row.balance)}</b> },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            {move && row.isActive && row.kind === 'PETTY_CASH' && <button className="btn s" onClick={() => setDraft({ fromId: bank(row.book), toId: row.id, amount: room(row) ? String(room(row)) : '' })}>Isi ulang</button>}
            {can('accounting.settings') && <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>}
            {can('accounting.settings') && !row.systemKey && <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>}
          </div> },
        ]} />
      </QueryState>
    </Card>
    {separate && !!cash.data?.interbook.length && <Card title="Antar-buku" subtitle="Uang yang diterima atau dibayar satu buku untuk buku lain. Selesaikan dengan transfer antar rekening kedua buku.">
      <DataTable rows={cash.data.interbook.map((row) => ({ ...row, id: row.book }))} columns={[
        { label: 'Buku', render: (row) => bookLabel(row.book, profile) },
        { label: 'Piutang ke buku lain', render: (row) => <span className="tabular-nums">{rp(row.receivable)}</span> },
        { label: 'Utang ke buku lain', render: (row) => <span className="tabular-nums">{rp(row.payable)}</span> },
      ]} />
    </Card>}
    <TransfersCard profile={profile} />
    <Modal side open={!!editing} title={editing === 'new' ? 'Tambah rekening' : editing && `Ubah ${editing.name}`} onClose={() => setEditing(undefined)}>
      {editing && <CashForm key={editing === 'new' ? 'new' : editing.id} row={editing === 'new' ? undefined : editing} separate={separate} profile={profile} onDone={() => setEditing(undefined)} />}
    </Modal>
    <Modal side open={!!draft} title="Transfer antar rekening" onClose={() => setDraft(undefined)}>
      {draft && <TransferForm initial={draft} accounts={accounts} profile={profile} onDone={() => setDraft(undefined)} />}
    </Modal>
  </div>;
}

function CashForm({ row, separate, profile, onDone }: { row?: Cash; separate: boolean; profile: Profile; onDone: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const [kind, setKind] = useState(row?.kind ?? 'BANK');
  const petty = kind === 'PETTY_CASH';
  const staff = useResource<{ id: string; name: string }[]>('/accounting/cash-accounts/custodians', petty);
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const banklike = kind === 'BANK' || kind === 'E_WALLET';
  const save = useWrite((form: FormData) => {
    const body = {
      name: Text(form, 'name'), ...(separate && !row?.used ? { book: Text(form, 'book') } : {}),
      ...(can('unit.view') ? { propertyId: Text(form, 'propertyId') || null } : {}),
      ...(banklike ? { bankName: Text(form, 'bankName'), accountNo: Text(form, 'accountNo'), accountHolder: Text(form, 'accountHolder') } : {}),
      ...(petty ? { imprestAmount: NumberField(form, 'imprestAmount') || null, custodianUserId: Text(form, 'custodianUserId') || null } : {}),
    };
    return row ? patch(`/accounting/cash-accounts/${row.id}`, body) : post('/accounting/cash-accounts', { kind, ...body });
  }, () => { toast('Rekening disimpan'); onDone(); });
  return <QueryState pending={(petty && staff.isPending) || (can('unit.view') && properties.isPending)} error={staff.error ?? properties.error}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan rekening">
      <label>Jenis<select value={kind} disabled={!!row} onChange={(event) => setKind(event.target.value)}>
        {Object.entries(CASH_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Nama rekening<input name="name" required minLength={2} maxLength={120} defaultValue={row?.name} placeholder={petty ? 'Mis. Kas kecil engineering' : 'Mis. BCA operasional'} /></label>
      {separate && <label>Milik buku<select name="book" defaultValue={row?.book ?? 'OPERATOR'} disabled={row?.used} title={row?.used ? 'Sudah ada jurnalnya, jadi tidak bisa diubah' : undefined}>
        {(['OPERATOR', 'ESTATE'] as const).map((book) => <option key={book} value={book}>{bookLabel(book, profile)}</option>)}
      </select></label>}
      {can('unit.view') && <label>Properti<select name="propertyId" defaultValue={row?.propertyId ?? ''}>
        <option value="">Semua properti</option>{properties.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      {banklike && <>
        <label>{kind === 'BANK' ? 'Nama bank' : 'Penyedia'}<input name="bankName" maxLength={80} defaultValue={row?.bankName ?? ''} /></label>
        <label>Nomor rekening<input name="accountNo" maxLength={50} inputMode="numeric" defaultValue={row?.accountNo ?? ''} /></label>
        <label className="md:col-span-2">Atas nama<input name="accountHolder" maxLength={120} defaultValue={row?.accountHolder ?? ''} /></label>
      </>}
      {petty && <>
        <label>Plafon (Rp)<input name="imprestAmount" type="number" min={0} defaultValue={row?.imprestAmount ?? ''} placeholder="Mis. 2000000" /></label>
        <label>Pemegang<select name="custodianUserId" defaultValue={row?.custodianUserId ?? ''}>
          <option value="">Belum ditentukan</option>{staff.data?.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
        </select></label>
      </>}
    </Form>
  </QueryState>;
}

function TransferForm({ initial, accounts, profile, onDone }: { initial: Draft; accounts: Cash[]; profile: Profile; onDone: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState(initial);
  const active = accounts.filter((row) => row.isActive);
  const from = active.find((row) => row.id === draft.fromId);
  const to = active.find((row) => row.id === draft.toId);
  const save = useWrite((form: FormData) => post<{ number: string }>('/accounting/cash-transfers', {
    fromId: draft.fromId, toId: draft.toId, amount: Number(draft.amount), fee: NumberField(form, 'fee') || 0, date: Text(form, 'date'),
    reference: Text(form, 'reference') || undefined, notes: Text(form, 'notes') || undefined,
  }), ({ data }) => { toast(`Transfer ${data.number} dicatat`); onDone(); });
  const options = (except: string) => active.filter((row) => row.id !== except).map((row) => <option key={row.id} value={row.id}>{row.name} · {rp(row.balance)}</option>);
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan transfer">
    <label className="md:col-span-2">Dari rekening<select required value={draft.fromId} onChange={(event) => setDraft({ ...draft, fromId: event.target.value })}><option value="" disabled>Pilih rekening</option>{options(draft.toId)}</select></label>
    <label className="md:col-span-2">Ke rekening<select required value={draft.toId} onChange={(event) => setDraft({ ...draft, toId: event.target.value })}><option value="" disabled>Pilih rekening</option>{options(draft.fromId)}</select></label>
    <label>Jumlah (Rp)<input type="number" required min={1} value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} /></label>
    <label>Biaya admin (Rp)<input name="fee" type="number" min={0} defaultValue={0} /></label>
    <label>Tanggal<input name="date" type="date" required min={profile.startDate ?? undefined} max={profile.today} defaultValue={profile.today} /></label>
    <label>No. referensi<input name="reference" maxLength={120} placeholder="No. transfer / slip setoran" /></label>
    <label className="md:col-span-2">Catatan<input name="notes" maxLength={300} placeholder="Mis. setoran kas shift pagi" /></label>
    {to?.kind === 'PETTY_CASH' && to.imprestAmount && <p className="text-sm text-muted md:col-span-2">Plafon {to.name} {rp(to.imprestAmount)}, saldo sekarang {rp(to.balance)}.</p>}
    {from && to && from.book !== to.book && <p className="text-sm text-muted md:col-span-2">Kedua rekening milik buku yang berbeda, jadi transfer ini dicatat sebagai penyelesaian utang-piutang antar-buku.</p>}
  </Form>;
}

function TransfersCard({ profile }: { profile: Profile }) {
  const { can } = useAuth();
  const toast = useToast();
  const filters = useFilters({ from: `${profile.today.slice(0, 7)}-01`, to: profile.today });
  const list = useList<Transfer>(`/accounting/cash-transfers?${filters.params}`);
  const [voiding, setVoiding] = useState<Transfer>();
  const cancel = useWrite((form: FormData) => post(`/accounting/cash-transfers/${voiding!.id}/void`, { reason: Text(form, 'reason') }), () => { toast('Transfer dibatalkan'); setVoiding(undefined); });
  return <Card title="Riwayat transfer" subtitle="Setoran kas ke bank, isi ulang kas kecil, dan pindah rekening.">
    <ListFilters filters={filters} search="Nomor, referensi, atau catatan" status={{ POSTED: 'Tercatat', VOIDED: 'Dibatalkan' }} periodLabel="Tanggal" />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada transfer pada periode ini" columns={[
        { label: 'Tanggal', render: (row) => <>{fd(row.transferDate, true)}<p className="text-xs text-muted">{row.number}</p></> },
        { label: 'Dari → ke', render: (row) => <>{row.fromName} → {row.toName}<p className="text-xs text-muted">{[PURPOSES[row.purpose], row.reference, row.notes].filter(Boolean).join(' · ')}</p></> },
        { label: 'Jumlah', render: (row) => <><b className={row.status === 'VOIDED' ? 'line-through' : ''}>{rp(row.amount)}</b>{row.fee > 0 && <p className="text-xs text-muted">+ biaya {rp(row.fee)}</p>}</> },
        { label: 'Status', render: (row) => <><Chip color={row.status === 'POSTED' ? '--grn' : '--gry'}>{row.status === 'POSTED' ? 'Tercatat' : 'Dibatalkan'}</Chip>
          <p className="text-xs text-muted">{row.status === 'VOIDED' ? `${row.voidReason} · ${row.voidedByName ?? ''}` : row.createdByName}</p></> },
        { label: 'Aksi', render: (row) => row.status === 'POSTED' && can('accounting.journal') ? <button className="btn s d" onClick={() => { cancel.reset(); setVoiding(row); }}>Batalkan</button> : null },
      ]} />{list.pages}
    </QueryState>
    <Modal open={!!voiding} title={voiding && `Batalkan ${voiding.number}`} onClose={() => { if (!cancel.isPending) setVoiding(undefined); }}>
      {voiding && <Form onSubmit={(form) => cancel.mutate(form)} pending={cancel.isPending} error={cancel.error} action="Batalkan transfer">
        <p className="text-sm text-muted md:col-span-2">{voiding.fromName} → {voiding.toName} · {rp(voiding.amount)}. Sistem membuat jurnal pembalik dan saldo kedua rekening kembali.</p>
        <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. salah rekening tujuan" /></label>
      </Form>}
    </Modal>
  </Card>;
}
