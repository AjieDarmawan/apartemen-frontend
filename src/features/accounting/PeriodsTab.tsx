'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { onDay } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { amount, bookLabel, monthName, type Book, type Profile } from './shared';

type Period = {
  period: string; status: 'OPEN' | 'CLOSED'; beforeStart: boolean; closedAt: string | null; reopenedAt: string | null; reopenReason: string | null;
  journals: number; pending: number; yearClosing: { id: string; number: string } | null;
};

/** Tutup buku per bulan secara berurutan. Bulan tertutup tidak bisa diisi jurnal manual; jurnal otomatis digeser ke bulan terbuka. */
export function PeriodsTab({ profile, book, bookSelect }: { profile: Profile; book: Book; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const toast = useToast();
  const [year, setYear] = useState(Number(profile.today.slice(0, 4)));
  const periods = useResource<Period[]>(`/accounting/periods?year=${year}&book=${book}`);
  const rows = (periods.data ?? []).map((row) => ({ ...row, id: row.period }));
  const firstOpen = rows.find((row) => !row.beforeStart && row.status === 'OPEN');
  const lastClosed = [...rows].reverse().find((row) => row.status === 'CLOSED');
  const [reopening, setReopening] = useState<Period>();
  const [closing, setClosing] = useState<string>();
  const reopen = useWrite((form: FormData) => post('/accounting/periods/reopen', { book, period: reopening!.period, reason: Text(form, 'reason') }),
    () => { toast('Periode dibuka kembali'); setReopening(undefined); });
  const startYear = Number(profile.startDate?.slice(0, 4) ?? year);
  const years = Array.from({ length: Number(profile.today.slice(0, 4)) - startYear + 2 }, (_, i) => startYear + i);
  return <div className="space-y-4"><Card title={`Periode akuntansi${profile.bookMode === 'SEPARATE' ? ` · ${bookLabel(book, profile)}` : ''}`}
    subtitle="Tutup bulan setelah semua transaksinya lengkap dan dicek. Bulan harus ditutup berurutan; yang dibuka kembali hanya bulan tertutup terakhir.">
    <div className="list-filters">
      <label>Tahun<select value={year} onChange={(event) => setYear(Number(event.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
      {bookSelect}
    </div>
    <QueryState pending={periods.isPending} error={periods.error}>
      <DataTable rows={rows} columns={[
        { label: 'Bulan', render: (row) => <b>{monthName(row.period)}</b> },
        { label: 'Jurnal', render: (row) => <>{row.journals}{row.pending > 0 && <p className="text-xs" style={{ color: 'var(--amb)' }}>{row.pending} menunggu persetujuan</p>}</> },
        { label: 'Status', render: (row) => row.beforeStart ? <span className="text-sm text-muted">Sebelum tanggal mulai</span> : <>
          <Chip color={row.status === 'CLOSED' ? '--gry' : '--grn'}>{row.status === 'CLOSED' ? 'Ditutup' : 'Terbuka'}</Chip>
          {row.closedAt && row.status === 'CLOSED' && <p className="text-xs text-muted">Ditutup {onDay(row.closedAt)}{row.yearClosing && ` · jurnal penutup ${row.yearClosing.number}`}</p>}
          {row.reopenReason && row.status === 'OPEN' && <p className="text-xs text-muted">Dibuka kembali: {row.reopenReason}</p>}</> },
        { label: 'Aksi', render: (row) => !can('accounting.close') || row.beforeStart ? null : <div className="flex gap-2">
          {row.period === firstOpen?.period && row.period < profile.today.slice(0, 7) + '-01' &&
            <button className="btn s" onClick={() => setClosing(row.period)}>{row.period.slice(5, 7) === '12' ? 'Tutup tahun buku' : 'Tutup bulan'}</button>}
          {row.period === lastClosed?.period && <button className="btn s d" onClick={() => { reopen.reset(); setReopening(row); }}>Buka kembali</button>}
        </div> },
      ]} />
    </QueryState>
    {closing && <CloseDialog period={closing} book={book} onClose={() => setClosing(undefined)} />}
    <Modal open={!!reopening} title={reopening && `Buka kembali ${monthName(reopening.period)}`} onClose={() => { if (!reopen.isPending) setReopening(undefined); }}>
      {reopening && <Form onSubmit={(form) => reopen.mutate(form)} pending={reopen.isPending} error={reopen.error} action="Buka kembali periode">
        <p className="text-sm text-muted md:col-span-2">Laporan bulan ini bisa berubah setelah dibuka.{reopening.yearClosing && ` Jurnal penutup ${reopening.yearClosing.number} ikut dibalik.`} Alasannya dicatat di riwayat aktivitas.</p>
        <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. nota PLN November baru diterima" /></label>
      </Form>}
    </Modal>
  </Card><CheckCard profile={profile} /></div>;
}

type CloseCheck = { key: string; label: string; level: 'OK' | 'WARN' | 'BLOCK'; detail: string };
const LEVEL: Record<string, [string, string]> = { OK: ['Beres', '--grn'], WARN: ['Perlu dicek', '--amb'], BLOCK: ['Harus dibereskan', '--red'] };
// Tempat membereskan tiap pengecekan.
const FIX: Record<string, string> = {
  PREVIOUS: '/akuntansi?tab=periode', PENDING_JOURNALS: '/akuntansi', ALLOCATION: '/akuntansi?tab=alokasi', ALLOCATION_REST: '/akuntansi?tab=alokasi', PAYMENTS: '/pembayaran', SETTLEMENTS: '/kasbon',
  BILLS: '/pembelian?tab=tagihan', WRITE_OFFS: '/piutang?tab=nota',
};
const fixPath = (key: string) => FIX[key] ?? (key.startsWith('BANK_') ? '/akuntansi?tab=rekonsiliasi' : undefined);

/** Daftar cek sebelum menutup bulan. Desember menutup seluruh tahun bukunya. */
function CloseDialog({ period, book, onClose }: { period: string; book: Book; onClose: () => void }) {
  const toast = useToast();
  const yearEnd = period.slice(5, 7) === '12';
  const data = useResource<{ checks: CloseCheck[]; canClose: boolean }>(`/accounting/periods/checklist?period=${period}&book=${book}`);
  const close = useWrite(() => (yearEnd ? post<{ netProfit?: number }>(`/accounting/fiscal-years/${period.slice(0, 4)}/close`, { book }) : post<{ netProfit?: number }>('/accounting/periods/close', { book, period })),
    ({ data: row }) => { toast(yearEnd ? `Tahun buku ${period.slice(0, 4)} ditutup. Laba ${rp(row.netProfit ?? 0)} pindah ke laba ditahan` : `${monthName(period)} ditutup`); onClose(); });
  const d = data.data;
  const order = ['BLOCK', 'WARN', 'OK'];
  return <Modal open title={yearEnd ? `Tutup tahun buku ${period.slice(0, 4)}` : `Tutup ${monthName(period)}`} description={yearEnd ? 'Desember ditutup, lalu laba setahun dipindah ke laba ditahan.' : 'Setelah ditutup, jurnal bulan ini tidak bisa diubah.'} onClose={() => { if (!close.isPending) onClose(); }}>
    <QueryState pending={data.isPending} error={data.error}>{d && <div className="space-y-4">
      <ul className="divide-y divide-line">{[...d.checks].sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level)).map((row) => <li key={row.key} className="flex flex-wrap items-start justify-between gap-2 py-2">
        <span className="min-w-0 flex-1"><b>{row.label}</b>{row.level !== 'OK' && <p className="text-sm text-muted">{row.detail}{fixPath(row.key) && <> <Link href={fixPath(row.key)!} className="underline" onClick={onClose}>Buka</Link></>}</p>}</span>
        <Chip color={LEVEL[row.level]![1]}>{LEVEL[row.level]![0]}</Chip></li>)}</ul>
      {Boolean(close.error) && <ErrorState error={close.error} />}
      <div className="flex flex-wrap items-center justify-end gap-3">{!d.canClose ? <p className="text-sm text-muted">Bereskan dulu yang merah.</p> : d.checks.some((row) => row.level === 'WARN') && <p className="text-sm text-muted">Yang kuning boleh dilewati bila memang disengaja.</p>}
        <button className="btn p" disabled={!d.canClose || close.isPending} aria-busy={close.isPending} onClick={() => close.mutate(undefined)}>{yearEnd ? 'Tutup tahun buku' : 'Tutup bulan'}</button></div>
    </div>}</QueryState>
  </Modal>;
}

type Check = { key: string; label: string; book: string; ledger: number; subledger: number; difference: number };

/** Buku pembantu (data operasional) dibandingkan dengan buku besar, dan pengakuan pendapatan sewa manual. */
function CheckCard({ profile }: { profile: Profile }) {
  const { can } = useAuth();
  const toast = useToast();
  const checks = useResource<Check[]>('/accounting/reconciliation');
  const recognize = useWrite((asOf: string) => post<{ asOf: string; bookings: number; amount: number }>('/accounting/recognize-rent', { asOf }),
    ({ data }) => toast(data.bookings ? `Pendapatan sewa ${rp(data.amount)} dari ${data.bookings} booking diakui s.d. ${fd(data.asOf, true)}` : 'Tidak ada pendapatan sewa baru yang perlu diakui'));
  const depreciate = useWrite(() => post<{ through: string; assets: number; total: number }>('/accounting/depreciation'),
    ({ data }) => toast(data.total ? `Penyusutan ${rp(data.total)} dari ${data.assets} aset dijurnal s.d. ${fd(data.through, true)}` : `Penyusutan sudah lengkap s.d. ${fd(data.through, true)}`));
  return <Card title="Cek sebelum tutup buku" subtitle="Angka di data operasional harus sama dengan buku besar. Pendapatan sewa dan penyusutan aset dijurnal otomatis tiap akhir bulan."
    actions={<>{can('accounting.journal') && <button className="btn s" aria-busy={depreciate.isPending} disabled={depreciate.isPending} onClick={() => depreciate.mutate(undefined)}>Hitung penyusutan</button>}{can('accounting.close') && <button className="btn s" aria-busy={recognize.isPending} disabled={recognize.isPending} onClick={() => recognize.mutate(profile.today)}>Akui sewa s.d. hari ini</button>}</>}>
    {Boolean(depreciate.error) && <ErrorState error={depreciate.error} />}
    {Boolean(recognize.error) && <ErrorState error={recognize.error} />}
    <QueryState pending={checks.isPending} error={checks.error}>
      <DataTable rows={(checks.data ?? []).map((row) => ({ ...row, id: row.key }))} columns={[
        { label: 'Pengecekan', render: (row) => <>{row.label}{profile.bookMode === 'SEPARATE' && <p className="text-xs text-muted">{bookLabel(row.book, profile)}</p>}</> },
        { label: 'Data operasional', render: (row) => <span className="tabular-nums">{amount(row.subledger)}</span> },
        { label: 'Buku besar', render: (row) => <span className="tabular-nums">{amount(row.ledger)}</span> },
        { label: 'Hasil', render: (row) => row.difference === 0 ? <Chip color="--grn">Cocok</Chip> : <Chip color="--red">Selisih {amount(row.difference)}</Chip> },
      ]} />
    </QueryState>
    {checks.data?.some((row) => row.difference !== 0) && <p className="mt-2 text-sm text-muted">Selisih biasanya karena saldo awal belum lengkap, atau tagihan lama (sebelum tanggal mulai) berubah setelah akuntansi aktif.</p>}
  </Card>;
}
