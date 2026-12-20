'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, useList, useResource, useWrite } from '@/components/Workspace';
import { monthName } from '@/features/accounting/shared';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { payBody, PayFields, ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { downloadCsv } from '@/lib/csv';
import { fd, rp } from '@/lib/format';
import { todayIn } from '@/lib/period';

type Due = { ownerId: string; ownerName: string; bankName: string | null; account: string | null; holder: string | null; amount: number; statements: { id: string; number: string; unitNumber: string; period: string; netPayable: number }[] };
type Payout = { id: string; number: string; ownerName: string; payoutDate: string; amount: number; method: string; cashAccountName: string | null; reference: string | null; status: string; voidReason: string | null; createdByName: string | null; statements: { id: string; number: string }[] };

export function useCash() {
  const { user, can } = useAuth();
  const cash = useResource<{ id: string; name: string; kind: string; restrictedFor: string | null }[]>('/accounting/cash-accounts/options', can('owner.share.pay'));
  return { today: todayIn(user?.company?.timezone), cash: (cash.data ?? []).filter((row) => !row.restrictedFor) };
}
const unitsOf = (row: Due) => row.statements.map((item) => `${item.unitNumber} ${monthName(item.period)}`).join(', ');

export function PayoutsTab() {
  const { can } = useAuth();
  const toast = useToast();
  const { today, cash } = useCash();
  const due = useResource<Due[]>('/owner-payouts/due');
  const filters = useFilters({ status: 'POSTED' });
  const list = useList<Payout>(`/owner-payouts?${filters.params}`);
  const [paying, setPaying] = useState<Due & { ref: string }>();
  const [picked, setPicked] = useState<string[]>([]);
  const [ask, setAsk] = useState<Ask>();
  const save = useWrite((form: FormData) => { const { paymentDate, ...body } = payBody(form); return post<{ number: string }>('/owner-payouts', { ...body, payoutDate: paymentDate, statementIds: picked, clientRef: paying!.ref }); }, ({ data }) => { toast(`${data.number} dicatat`); setPaying(undefined); });
  const rows = due.data ?? [];
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const bare = rows.filter((row) => !row.account).length;
  const chosen = paying?.statements.filter((row) => picked.includes(row.id)).reduce((sum, row) => sum + row.netPayable, 0) ?? 0;
  return <div className="space-y-4">
    <Card title="Siap dibayar" subtitle={rows.length ? `${rows.length} pembayaran, jumlahnya ${rp(total)}${bare ? `. ${bare} belum punya nomor rekening.` : ''}` : undefined}
      actions={rows.length > 0 && <button className="btn" onClick={() => downloadCsv(`bagi-hasil-${today}.csv`, [['Bank', 'Nomor rekening', 'Atas nama', 'Nominal', 'Berita'], ...rows.map((row) => [row.bankName, row.account, row.holder, row.amount, `Bagi hasil ${unitsOf(row)}`])])}><Download size={17} aria-hidden />Daftar transfer (CSV)</button>}>
      <QueryState pending={due.isPending} error={due.error}>
        <DataTable rows={rows.map((row) => ({ ...row, id: row.statements[0]!.id }))} empty="Semua laporan yang disetujui sudah dibayar" columns={[
          { label: 'Pemilik', render: (row) => <><b>{row.ownerName}</b><p className="text-xs text-muted">{unitsOf(row)}</p></> },
          { label: 'Rekening', render: (row) => row.account ? <>{[row.bankName, row.account].filter(Boolean).join(' ')}{row.holder && <p className="text-xs text-muted">a.n. {row.holder}</p>}</> : <span className="text-danger">Belum diisi</span> },
          { label: 'Nominal', render: (row) => <b className="tabular-nums">{rp(row.amount)}</b> },
          { label: 'Aksi', render: (row) => can('owner.share.pay') && <button className="btn s p" onClick={() => { save.reset(); setPicked(row.statements.map((item) => item.id)); setPaying({ ...row, ref: crypto.randomUUID() }); }}>Bayar</button> },
        ]} />
      </QueryState>
    </Card>
    <Card title="Riwayat pembayaran">
      <ListFilters filters={filters} search="Nomor, referensi, atau pemilik" status={{ POSTED: 'Tercatat', VOIDED: 'Dibatalkan' }} periodLabel="Tanggal" />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada pembayaran" columns={[
          { label: 'Pembayaran', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{fd(row.payoutDate, true)} · {row.createdByName}</p></> },
          { label: 'Pemilik', render: (row) => <>{row.ownerName}<p className="text-xs text-muted">{row.statements.map((item) => item.number).join(', ')}</p></> },
          { label: 'Nominal', render: (row) => <><b className={`tabular-nums ${row.status === 'VOIDED' ? 'line-through' : ''}`}>{rp(row.amount)}</b><p className="text-xs text-muted">{[row.cashAccountName ?? PAYMENT_METHODS[row.method], row.reference].filter(Boolean).join(' · ')}</p></> },
          { label: 'Status', render: (row) => <><Chip color={row.status === 'POSTED' ? '--grn' : '--gry'}>{row.status === 'POSTED' ? 'Tercatat' : 'Dibatalkan'}</Chip>{row.voidReason && <p className="text-xs text-muted">{row.voidReason}</p>}</> },
          { label: 'Aksi', render: (row) => row.status === 'POSTED' && can('owner.share.pay') && <button className="btn s d" onClick={() => setAsk({ path: `/owner-payouts/${row.id}/void`, title: `Batalkan ${row.number}`, text: `${row.ownerName} · ${rp(row.amount)}. Laporannya kembali siap dibayar.`, action: 'Batalkan pembayaran', done: 'Pembayaran dibatalkan' })}>Batalkan</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={!!paying} title={paying && `Bayar ${paying.ownerName}`} description={paying && ([paying.bankName, paying.account, paying.holder && `a.n. ${paying.holder}`].filter(Boolean).join(' ') || 'Rekening belum diisi')} onClose={() => { if (!save.isPending) setPaying(undefined); }}>
      {paying && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Catat pembayaran" disabled={!picked.length}>
        <fieldset className="space-y-2 md:col-span-2">{paying.statements.map((row) => <label key={row.id} className="flex items-center"><input type="checkbox" checked={picked.includes(row.id)} onChange={(event) => setPicked(event.target.checked ? [...picked, row.id] : picked.filter((item) => item !== row.id))} />
          <span className="grow">Unit {row.unitNumber} · {monthName(row.period)}</span><span className="tabular-nums">{rp(row.netPayable)}</span></label>)}
          <p className="text-right">Jumlah <b className="tabular-nums">{rp(chosen)}</b></p></fieldset>
        <PayFields options={{ today, cash }} />
      </Form>}
    </Modal>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </div>;
}
