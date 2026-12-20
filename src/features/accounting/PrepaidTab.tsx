'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { AccountOptions, amount, bookLabel, monthName, useAccounts, type BookFilter, type Profile } from './shared';

type Schedule = {
  id: string; sourceType: string; document: string; description: string; book: string; accountName: string | null; propertyName: string | null; startPeriod: string; endPeriod: string; months: number; total: number; amortized: number; status: string; endedReason: string | null;
  amortizations: { period: string; amount: number }[];
};
const STATUS: Record<string, string> = { ACTIVE: 'Berjalan', DONE: 'Selesai', ENDED: 'Dihentikan', CANCELLED: 'Dokumen dibatalkan' };
const COLOR: Record<string, string> = { ACTIVE: '--blu', DONE: '--grn', ENDED: '--gry', CANCELLED: '--gry' };

/** Biaya yang dibayar sekaligus untuk beberapa bulan, dibebankan rata tiap akhir bulan. */
export function PrepaidTab({ profile, book, bookSelect }: { profile: Profile; book: BookFilter; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const [all, setAll] = useState(false);
  const list = useResource<Schedule[]>(`/accounting/prepaid-schedules?book=${book}&status=${all ? 'ALL' : 'ACTIVE'}`);
  const [open, setOpen] = useState<Schedule>();
  const [adding, setAdding] = useState(false);
  const [ask, setAsk] = useState<Ask>();
  const left = (list.data ?? []).filter((row) => row.status === 'ACTIVE').reduce((sum, row) => sum + row.total - row.amortized, 0);
  return <Card title="Biaya dibayar di muka" subtitle={`Asuransi, sewa, atau langganan untuk beberapa bulan. Yang belum dibebankan ${rp(left)}.`}
    actions={can('accounting.journal') && <button className="btn s" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />Sisa kontrak lama</button>}>
    <div className="list-filters">{bookSelect}<label>Tampilkan<select value={all ? '1' : ''} onChange={(event) => setAll(!!event.target.value)}><option value="">Masih berjalan</option><option value="1">Semua</option></select></label></div>
    <p className="mb-3 text-sm text-muted">Jadwal baru dibuat saat mencatat pengeluaran atau tagihan vendor: isi kolom Untuk berapa bulan.</p>
    <QueryState pending={list.isPending} error={list.error}>
      <DataTable rows={list.data ?? []} empty="Tidak ada biaya dibayar di muka" columns={[
        { label: 'Biaya', render: (row) => <><b>{row.description}</b><p className="text-xs text-muted">{[row.document, row.accountName, row.propertyName, profile.bookMode === 'SEPARATE' && bookLabel(row.book, profile)].filter(Boolean).join(' · ')}</p></> },
        { label: 'Masa', render: (row) => <>{monthName(row.startPeriod)} – {monthName(row.endPeriod)}<p className="text-xs text-muted">{row.months} bulan</p></> },
        { label: 'Nilai', render: (row) => <span className="tabular-nums">{rp(row.total)}</span> }, { label: 'Belum dibebankan', render: (row) => <b className="tabular-nums">{rp(row.status === 'CANCELLED' ? 0 : row.total - row.amortized)}</b> },
        { label: 'Status', render: (row) => <><Chip color={COLOR[row.status]!}>{STATUS[row.status]}</Chip>{row.endedReason && <p className="text-xs text-muted">{row.endedReason}</p>}</> },
        { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2"><button className="btn s" onClick={() => setOpen(row)}>Rincian</button>
          {row.status === 'ACTIVE' && can('accounting.journal') && <button className="btn s d" onClick={() => setAsk({ path: `/accounting/prepaid-schedules/${row.id}/end`, title: `Hentikan ${row.description}`, text: `Sisa ${rp(row.total - row.amortized)} langsung dibebankan hari ini. Pakai ini bila kontraknya berhenti lebih awal.`, action: 'Bebankan sisanya', done: 'Sisa biaya dibebankan' })}>Hentikan</button>}</div> },
      ]} />
    </QueryState>
    <Modal open={!!open} title={open?.description} description={open && `${open.document} · ${rp(open.total)} untuk ${open.months} bulan`} onClose={() => setOpen(undefined)}>
      {open && <DataTable rows={open.amortizations.map((row) => ({ ...row, id: row.period }))} empty="Belum ada bulan yang dibebankan" columns={[{ label: 'Bulan', render: (row) => monthName(row.period) }, { label: 'Dibebankan', render: (row) => <span className="tabular-nums">{amount(row.amount)}</span> }]} />}
    </Modal>
    <Modal open={adding} title="Sisa kontrak sebelum memakai akuntansi" description="Untuk biaya yang sudah dibayar sebelum tanggal mulai. Nilainya masuk lewat saldo awal akun Biaya dibayar di muka." onClose={() => setAdding(false)}>{adding && <ManualForm profile={profile} book={book} onDone={() => setAdding(false)} />}</Modal>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </Card>;
}

function ManualForm({ profile, book, onDone }: { profile: Profile; book: BookFilter; onDone: () => void }) {
  const toast = useToast();
  const accounts = useAccounts();
  const save = useWrite((form: FormData) => post('/accounting/prepaid-schedules', { description: Text(form, 'description'), book: book === 'ALL' ? 'OPERATOR' : book, expenseAccountId: Text(form, 'accountId'), startPeriod: `${Text(form, 'month')}-01`, months: NumberField(form, 'months'), total: NumberField(form, 'total') }), () => { toast('Jadwal disimpan'); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? accounts.error} action="Simpan jadwal">
    <label className="md:col-span-2">Keterangan<input name="description" required minLength={3} maxLength={200} placeholder="Mis. sisa asuransi gedung 2026" /></label>
    <label className="md:col-span-2">Akun beban<select name="accountId" required defaultValue=""><option value="" disabled>Pilih akun</option><AccountOptions accounts={(accounts.data ?? []).filter((row) => ['COGS', 'EXPENSE', 'OTHER_EXPENSE'].includes(row.type))} /></select></label>
    <label>Sisa nilai (Rp)<input name="total" type="number" required min={1} /></label><label>Sisa bulan<input name="months" type="number" required min={2} max={120} /></label>
    <label>Dibebankan mulai<input name="month" type="month" required min={profile.startDate?.slice(0, 7)} defaultValue={profile.startDate?.slice(0, 7)} /></label>
  </Form>;
}
