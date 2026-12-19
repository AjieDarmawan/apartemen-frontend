'use client';

import { useState } from 'react';
import { Card, Empty } from '@/components/ui';
import { QueryState, useResource } from '@/components/Workspace';
import { downloadCsv } from '@/lib/csv';
import { fd } from '@/lib/format';
import { AccountOptions, amount, bookLabel, SOURCE_TYPES, useAccounts, type BookFilter, type Profile } from './shared';

type Ledger = {
  account: { id: string; code: string; name: string; normalBalance: string };
  opening: number; closing: number; truncated: boolean; totals: { debit: number; credit: number };
  lines: { entryId: string; number: string; date: string; memo: string; sourceType: string; book: string; debit: number; credit: number; balance: number }[];
};

/** Buku besar satu akun: saldo awal, mutasi dengan saldo berjalan, saldo akhir. */
export function LedgerTab({ profile, book, bookSelect }: { profile: Profile; book: BookFilter; bookSelect: React.ReactNode }) {
  const accounts = useAccounts();
  const [accountId, setAccountId] = useState('');
  const [from, setFrom] = useState(`${profile.today.slice(0, 7)}-01`);
  const [to, setTo] = useState(profile.today);
  const valid = !!accountId && from <= to;
  const ledger = useResource<Ledger>(`/accounting/ledger?${new URLSearchParams({ accountId, from, to, book })}`, valid);
  const data = ledger.data;
  const exportCsv = () => data && downloadCsv(`buku-besar-${data.account.code}-${from}-${to}.csv`, [
    ['Tanggal', 'Nomor', 'Keterangan', 'Asal', 'Debit', 'Kredit', 'Saldo'],
    [from, '', 'Saldo awal', '', '', '', data.opening],
    ...data.lines.map((row) => [row.date, row.number, row.memo, SOURCE_TYPES[row.sourceType] ?? row.sourceType, row.debit, row.credit, row.balance]),
    [to, '', 'Saldo akhir', '', data.totals.debit, data.totals.credit, data.closing],
  ]);
  return <Card title="Buku besar" subtitle="Pilih akun untuk melihat semua mutasinya. Saldo dihitung di sisi normal akun."
    actions={<button className="btn s" onClick={exportCsv} disabled={!data}>Unduh CSV</button>}>
    <div className="list-filters">
      <label>Akun<select value={accountId} onChange={(event) => setAccountId(event.target.value)}>
        <option value="">Pilih akun</option>{accounts.data && <AccountOptions accounts={accounts.data} />}
      </select></label>
      <label>Dari<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>Sampai<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      {bookSelect}
    </div>
    {from > to && <p className="text-sm" style={{ color: "var(--red)" }} role="alert">Tanggal mulai tidak boleh setelah tanggal selesai.</p>}
    {!accountId ? <Empty>Pilih akun dulu</Empty> : <QueryState pending={ledger.isPending} error={ledger.error}>{data && <>
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr><th scope="col">Tanggal</th><th scope="col">Nomor</th><th scope="col">Keterangan</th><th scope="col" className="text-right">Debit</th><th scope="col" className="text-right">Kredit</th><th scope="col" className="text-right">Saldo</th></tr></thead>
        <tbody>
          <tr><td>{fd(from, true)}</td><td /><td><b>Saldo awal</b></td><td /><td /><td className="text-right tabular-nums"><b>{amount(data.opening)}</b></td></tr>
          {data.lines.map((row, i) => <tr key={`${row.entryId}-${i}`}>
            <td>{fd(row.date, true)}</td><td className="text-sm">{row.number}</td>
            <td>{row.memo}<p className="text-xs text-muted">{SOURCE_TYPES[row.sourceType] ?? row.sourceType}{book === 'ALL' && ` · ${bookLabel(row.book, profile)}`}</p></td>
            <td className="text-right tabular-nums">{amount(row.debit)}</td><td className="text-right tabular-nums">{amount(row.credit)}</td>
            <td className="text-right tabular-nums">{amount(row.balance)}</td>
          </tr>)}
        </tbody>
        <tfoot><tr><th scope="row" colSpan={3}>Saldo akhir</th><td className="text-right tabular-nums"><b>{amount(data.totals.debit)}</b></td>
          <td className="text-right tabular-nums"><b>{amount(data.totals.credit)}</b></td><td className="text-right tabular-nums"><b>{amount(data.closing)}</b></td></tr></tfoot>
      </table></div>
      {data.truncated && <p className="text-sm text-muted">Hanya 2.000 baris pertama yang ditampilkan; persempit rentang tanggal untuk melihat sisanya.</p>}
    </>}</QueryState>}
  </Card>;
}
