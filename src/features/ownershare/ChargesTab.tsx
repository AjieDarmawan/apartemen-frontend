'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { AccountOptions, useAccounts } from '@/features/accounting/shared';
import { payBody, PayFields, ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { todayIn } from '@/lib/period';
import { useCash } from './PayoutsTab';
import { CHARGE_COLORS, CHARGE_STATUS, SETTLEMENTS } from './shared';

type Charge = {
  id: string; number: string; unitNumber: string; ownerName: string; sourceType: string; document: string | null; description: string; chargeDate: string; amount: number; left: number; status: string;
  settlements: { id: string; kind: string; amount: number; settledOn: string; note: string | null }[];
};

/** Biaya unit yang ditanggung pemilik: dipotong dari bagi hasil berikutnya, atau dibayar langsung. */
export function ChargesTab() {
  const { can } = useAuth();
  const toast = useToast();
  const filters = useFilters({ status: 'OPEN' });
  const list = useList<Charge>(`/owner-charges?${filters.params}`);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string>();
  const [ask, setAsk] = useState<Ask>();
  const { today, cash } = useCash();
  const row = list.result.data?.data.find((item) => item.id === open);
  const pay = useWrite((form: FormData) => { const { reference, ...body } = payBody(form); return post(`/owner-charges/${row!.id}/pay`, { ...body, amount: NumberField(form, 'amount'), note: reference }); }, () => { toast('Pembayaran pemilik dicatat'); setOpen(undefined); });
  return <Card title="Tagihan ke pemilik" subtitle={`Belum lunas ${rp(Number(list.result.data?.meta?.open ?? 0))}. Dipotong otomatis dari laporan bagi hasil berikutnya.`}
    actions={can('owner.share.manage') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tagihan manual</button>}>
    <ListFilters filters={filters} search="Nomor, keterangan, unit, atau pemilik" status={CHARGE_STATUS} period={false} />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada tagihan" columns={[
        { label: 'Tagihan', render: (item) => <>{item.description}<p className="text-xs text-muted">{[item.number, fd(item.chargeDate, true), item.document && `dari ${item.document}`].filter(Boolean).join(' · ')}</p></> },
        { label: 'Pemilik', render: (item) => <>{item.ownerName}<p className="text-xs text-muted">Unit {item.unitNumber}</p></> },
        { label: 'Nilai', render: (item) => <><b className="tabular-nums">{rp(item.amount)}</b>{item.left !== 0 && item.left !== item.amount && <p className="text-xs text-muted">sisa {rp(item.left)}</p>}</> },
        { label: 'Status', render: (item) => <Chip color={CHARGE_COLORS[item.status]!}>{CHARGE_STATUS[item.status]}</Chip> },
        { label: 'Aksi', render: (item) => (item.status === 'OPEN' || item.settlements.length > 0) && <button className="btn s" onClick={() => { pay.reset(); setOpen(item.id); }}>{item.status === 'OPEN' && can('owner.share.pay') && item.amount > 0 ? 'Bayar / detail' : 'Detail'}</button> },
      ]} />{list.pages}
    </QueryState>
    <Modal open={creating} side title="Tagihan manual ke pemilik" onClose={() => setCreating(false)}>{creating && <NewCharge today={today} onDone={() => setCreating(false)} />}</Modal>
    <Modal open={!!row} wide title={row && `${row.number} · ${row.ownerName}`} description={row && `Unit ${row.unitNumber} · ${row.description}`} onClose={() => { if (!pay.isPending) setOpen(undefined); }}>{row && <div className="space-y-5">
      <p>Nilai <b className="tabular-nums">{rp(row.amount)}</b>{row.status === 'OPEN' && <>, sisa <b className="tabular-nums">{rp(row.left)}</b></>}</p>
      {row.settlements.length > 0 && <DataTable rows={row.settlements} columns={[
        { label: 'Pelunasan', render: (item) => <>{SETTLEMENTS[item.kind]}<p className="text-xs text-muted">{[fd(item.settledOn, true), item.note].filter(Boolean).join(' · ')}</p></> }, { label: 'Nilai', render: (item) => <span className="tabular-nums">{rp(item.amount)}</span> },
        { label: 'Aksi', render: (item) => item.kind !== 'OFFSET' && can('owner.share.approve') && <button className="btn s d" onClick={() => setAsk({ path: `/owner-charges/settlements/${item.id}/void`, title: 'Batalkan pelunasan', text: `${SETTLEMENTS[item.kind]} ${rp(item.amount)}. Tagihannya terbuka lagi.`, action: 'Batalkan pelunasan', done: 'Pelunasan dibatalkan' })}>Batalkan</button> },
      ]} />}
      {row.status === 'OPEN' && row.amount > 0 && can('owner.share.pay') && <section><h3 className="mb-2 font-bold">Pemilik membayar langsung</h3><Form onSubmit={(form) => pay.mutate(form)} pending={pay.isPending} error={pay.error} action="Catat pembayaran">
        <label>Nominal (Rp)<input name="amount" type="number" required min={1} max={row.left} defaultValue={row.left} /></label><PayFields options={{ today, cash }} /></Form></section>}
      {row.status === 'OPEN' && <div className="flex flex-wrap gap-2">
        {can('owner.share.approve') && <button className="btn s" onClick={() => setAsk({ path: `/owner-charges/${row.id}/waive`, title: `Hapuskan ${row.number}`, text: `Sisa ${rp(row.left)} kembali menjadi beban operator.`, action: 'Hapuskan tagihan', done: 'Tagihan dihapuskan' })}>Hapuskan</button>}
        {row.sourceType === 'MANUAL' && !row.settlements.length && can('owner.share.manage') && <button className="btn s d" onClick={() => setAsk({ path: `/owner-charges/${row.id}/cancel`, title: `Batalkan ${row.number}`, text: 'Dipakai bila tagihannya salah catat.', action: 'Batalkan tagihan', done: 'Tagihan dibatalkan' })}>Batalkan</button>}</div>}
    </div>}</Modal>
    <ReasonDialog ask={ask} onClose={() => { setAsk(undefined); setOpen(undefined); }} />
  </Card>;
}

type Owned = { id: string; number: string; owner: { name: string; isCompany: boolean } | null };
function NewCharge({ today, onDone }: { today: string; onDone: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const units = useResource<Owned[]>('/unit-ownerships');
  const accounts = useAccounts(can('accounting.view'));
  const save = useWrite((form: FormData) => post('/owner-charges', { unitId: Text(form, 'unitId'), description: Text(form, 'description'), amount: NumberField(form, 'amount'), chargeDate: Text(form, 'chargeDate'), accountId: Text(form, 'accountId') || undefined, clientRef: ref }), () => { toast('Tagihan pemilik dicatat'); onDone(); });
  return <QueryState pending={units.isPending} error={units.error}><Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan tagihan">
    <p className="text-sm text-muted md:col-span-2">Untuk biaya yang terlanjur dicatat sebagai beban operator. Biaya baru lebih mudah: centang Ditanggung pemilik unit saat mencatatnya di Pengeluaran atau Tagihan vendor.</p>
    <label className="md:col-span-2">Unit<select name="unitId" required defaultValue=""><option value="" disabled>Pilih unit</option>{units.data?.filter((row) => row.owner && !row.owner.isCompany).map((row) => <option key={row.id} value={row.id}>{row.number} · {row.owner!.name}</option>)}</select></label>
    <label className="md:col-span-2">Keterangan<input name="description" required minLength={3} maxLength={300} placeholder="Mis. Ganti kompresor AC" /></label>
    <label>Nominal (Rp)<input name="amount" type="number" required min={1} /></label>
    <label>Tanggal<input name="chargeDate" type="date" required max={today} defaultValue={today} /></label>
    {accounts.data && <label className="md:col-span-2">Akun biaya yang dikurangi<select name="accountId" defaultValue=""><option value="">Pemeliharaan unit (bawaan)</option><AccountOptions accounts={accounts.data.filter((row) => ['COGS', 'EXPENSE', 'OTHER_EXPENSE'].includes(row.type))} /></select></label>}
  </Form></QueryState>;
}
