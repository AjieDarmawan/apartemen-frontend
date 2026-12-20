'use client';

import { useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Attachments } from '@/components/Attachments';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { api, get, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { FINANCE_COLORS, PAYMENT_METHODS } from '@/features/finance/labels';
import { useReceiveMethods } from '@/features/finance/useStaffSettings';
import { BILL_STATUS, CASHLESS, DRAFT_STATE, FEE_KINDS, monthLabel, shiftMonth } from './labels';
import { MetersTab } from './MetersTab';
import { AdjustDialog } from '@/features/receivables/AdjustDialog';
import { RatesTab } from './RatesTab';
import { usePropertyPicker } from './usePropertyPicker';

type Bill = {
  id: string; number: string; unitNumber: string | null; owner: { name: string; phone: string }; kind: string; period: string | null;
  issueDate: string; dueDate: string; total: number; paidAmount: number; creditedAmount: number; status: string;
};
type BillDetail = Bill & {
  propertyName: string; notes: string | null; cancelReason: string | null; createdByName: string | null; lateFeeApplied: boolean;
  lines: { id: string; kind: string; description: string; quantity: number; unitPrice: number; amount: number }[];
  payments: { id: string; amount: number; method: string; reference: string; paidAt: string; receiptNumber: string; status: string; voidReason: string | null; recordedByName: string | null; voidedByName: string | null }[];
};
type Draft = {
  unitId: string; unitNumber: string; areaM2: number; owner: { name: string } | null; total: number; state: string; invoiceNumber: string | null; warnings: string[];
  lines: { kind: string; description: string; amount: number }[];
};
const OPEN = ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE'];
const TABS = [['', 'Tagihan iuran', 'building.billing'], ['bukti', 'Cek bukti transfer', 'building.billing'], ['meteran', 'Catat meteran', ''], ['tarif', 'Tarif', '']] as const;

/** Menu Iuran & utilitas: tab Tagihan, Bukti transfer (?tab=bukti), Meteran (?tab=meteran), Tarif (?tab=tarif). */
export function BillingPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : tabs[0]![0];
  return <>
    <PageHeader title={pageTitle('/iuran', tab)} subtitle="Tagihan bulanan ke pemilik unit: IPL, service charge, sinking fund, listrik, dan air." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan iuran">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/iuran?tab=${value}` : '/iuran', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'meteran' ? <MetersTab /> : tab === 'tarif' ? <RatesTab /> : tab === 'bukti' ? <ClaimsTab /> : <BillsTab />}
  </>;
}

function BillsTab() {
  const { user } = useAuth();
  const filters = useFilters({ status: OPEN.join(',') });
  const [period, setPeriod] = useState('');
  const { propertyId, select } = usePropertyPicker();
  const params = new URLSearchParams(filters.params);
  params.delete('from'); params.delete('to');
  if (period) params.set('period', period);
  if (propertyId) params.set('propertyId', propertyId);
  const list = useList<Bill>(`/building-invoices?${params}`);
  const [open, setOpen] = useState<string>();
  const [dialog, setDialog] = useState<'generate' | 'manual'>();
  const outstanding = Number(list.result.data?.meta?.outstanding ?? 0);
  const today = todayIn(user?.company?.timezone);

  return <div className="space-y-4">
    <Card title="Tagihan iuran" subtitle={`Sisa tagihan terbuka sesuai filter: ${rp(outstanding)}`} actions={<div className="flex flex-wrap gap-2">
      <button className="btn p" onClick={() => setDialog('generate')}>Terbitkan tagihan bulanan</button>
      <button className="btn" onClick={() => setDialog('manual')}>Tagihan manual</button>
    </div>}>
      <div className="list-filters">
        {select}
        <label>Periode<input type="month" value={period} max={shiftMonth(today.slice(0, 7), 1)} onChange={(event) => setPeriod(event.target.value)} /></label>
      </div>
      <ListFilters filters={filters} search="Nomor tagihan, pemilik, atau unit" period={false}
        status={[[OPEN.join(','), 'Belum lunas'], ...Object.entries(BILL_STATUS)]} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada tagihan" columns={[
          { label: 'Tagihan', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">Unit {row.unitNumber} · {row.period ? monthLabel(row.period) : 'Manual'}</p></> },
          { label: 'Pemilik', render: (row) => <>{row.owner.name}<p className="text-xs text-muted"><PhoneLink phone={row.owner.phone} /></p></> },
          { label: 'Jatuh tempo', render: (row) => fd(row.dueDate, true) },
          { label: 'Jumlah', render: (row) => <>{rp(row.total)}{row.paidAmount + row.creditedAmount > 0 && row.status !== 'PAID' && <p className="text-xs text-muted">sisa {rp(row.total - row.paidAmount - row.creditedAmount)}</p>}</> },
          { label: 'Status', render: (row) => <Chip color={FINANCE_COLORS[row.status] ?? '--gry'}>{BILL_STATUS[row.status] ?? row.status}</Chip> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row.id)}>{OPEN.includes(row.status) ? 'Bayar / detail' : 'Detail'}</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    {open && <BillDialog id={open} onClose={() => setOpen(undefined)} />}
    {dialog === 'generate' && <GenerateDialog onClose={() => setDialog(undefined)} />}
    {dialog === 'manual' && <ManualDialog onClose={() => setDialog(undefined)} />}
  </div>;
}

type Claim = { id: string; invoiceId: string; invoiceNumber: string | null; ownerName: string | null; amount: number; status: string; reason: string | null; createdAt: string };
const CLAIM_STATUS: Record<string, string> = { SUBMITTED: 'Perlu dicek', ACCEPTED: 'Diterima', REJECTED: 'Ditolak' };
const CLAIM_COLORS: Record<string, string> = { SUBMITTED: '--amb', ACCEPTED: '--grn', REJECTED: '--red' };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

/** Bukti transfer yang dikirim pemilik dari aplikasi Penghuni. */
function ClaimsTab() {
  const [status, setStatus] = useState('SUBMITTED');
  const list = useList<Claim>(`/building-payment-claims?${new URLSearchParams(status ? { status } : {})}`);
  const [open, setOpen] = useState<string>();
  return <Card title="Bukti transfer dari aplikasi" subtitle="Cocokkan dengan mutasi rekening, lalu catat pembayarannya atau tolak dengan alasan.">
    <div className="list-filters">
      <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">Semua</option>{Object.entries(CLAIM_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
    </div>
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty={status === 'SUBMITTED' ? 'Tidak ada bukti yang perlu dicek' : 'Belum ada bukti transfer'} columns={[
        { label: 'Dikirim', render: (row) => when(row.createdAt) },
        { label: 'Pemilik', render: (row) => <b>{row.ownerName ?? '—'}</b> },
        { label: 'Tagihan', render: (row) => row.invoiceNumber ?? '—' },
        { label: 'Jumlah', render: (row) => rp(row.amount) },
        { label: 'Status', render: (row) => <><Chip color={CLAIM_COLORS[row.status] ?? '--gry'}>{CLAIM_STATUS[row.status] ?? row.status}</Chip>{row.reason && <p className="text-xs text-muted">{row.reason}</p>}</> },
        { label: 'Aksi', render: (row) => <button className={`btn s${row.status === 'SUBMITTED' ? ' p' : ''}`} onClick={() => setOpen(row.invoiceId)}>{row.status === 'SUBMITTED' ? 'Periksa' : 'Lihat tagihan'}</button> },
      ]} />{list.pages}
    </QueryState>
    {open && <BillDialog id={open} onClose={() => setOpen(undefined)} />}
  </Card>;
}

/** Di detail tagihan: bukti yang menunggu. Diterima = catat pembayarannya di form di bawahnya. */
function PendingClaim({ invoiceId }: { invoiceId: string }) {
  const toast = useToast();
  const claim = useResource<Claim[]>(`/building-payment-claims?status=SUBMITTED&invoiceId=${invoiceId}`).data?.[0];
  const [rejecting, setRejecting] = useState(false);
  const reject = useWrite((form: FormData) => post(`/building-payment-claims/${claim!.id}/reject`, { reason: Text(form, 'reason') }), () => { toast('Bukti ditolak, pemilik diberi tahu'); setRejecting(false); });
  if (!claim) return null;
  return <section className="rcpt space-y-3">
    <p><Chip color="--amb">Perlu dicek</Chip> Pemilik mengirim bukti transfer <b>{rp(claim.amount)}</b> pada {when(claim.createdAt)}.</p>
    <Attachments ownerType="PAYMENT_CLAIM" ownerId={claim.id} readOnly />
    <p className="text-sm text-muted">Uangnya sudah masuk? Isi [Catat pembayaran] di bawah, bukti ini otomatis diterima.</p>
    {rejecting ? <Form onSubmit={(form) => reject.mutate(form)} pending={reject.isPending} error={reject.error} action="Tolak bukti">
      <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Dibaca pemilik, mis. nominal tidak sesuai" /></label>
    </Form> : <button className="btn s d" onClick={() => { reject.reset(); setRejecting(true); }}>Tolak bukti</button>}
  </section>;
}

function GenerateDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const today = todayIn(user?.company?.timezone);
  const { propertyId, select } = usePropertyPicker();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const path = `/building-invoices/preview?propertyId=${propertyId}&period=${period}`;
  const preview = useQuery({ queryKey: ['resource', path], queryFn: () => get<Draft[]>(path), enabled: !!propertyId && /^\d{4}-\d{2}$/.test(period) });
  const meta = preview.data?.meta as { dueDate: string; ready: number; total: number; issued: number; noOwner: number; warned: number } | undefined;
  const [all, setAll] = useState(false);
  const rows = (preview.data?.data ?? []).filter((row) => all || row.state === 'READY' || row.state === 'ISSUED');
  const generate = useWrite((form: FormData) => post<{ count: number; total: number }>('/building-invoices/generate', { propertyId, period, dueDate: Text(form, 'dueDate') }),
    ({ data }) => { toast(data.count ? `${data.count} tagihan ${monthLabel(period)} terbit, total ${rp(data.total)}` : 'Tidak ada tagihan baru'); onClose(); });

  return <Modal open wide title="Terbitkan tagihan bulanan" onClose={() => { if (!generate.isPending) onClose(); }}>
    <div className="space-y-4">
      <div className="list-filters">
        {select}
        <label>Periode<input type="month" value={period} required max={shiftMonth(today.slice(0, 7), 1)} onChange={(event) => setPeriod(event.target.value)} /></label>
      </div>
      <QueryState pending={preview.isPending && preview.fetchStatus !== 'idle'} error={preview.error}>
        {meta && <>
          <p className="text-sm text-muted">
            {meta.ready} unit siap ditagih ({rp(meta.total)}){meta.issued ? `, ${meta.issued} unit sudah terbit sebelumnya` : ''}{meta.noOwner ? `, ${meta.noOwner} unit tanpa pemilik tidak ditagih` : ''}.
            Iuran memakai tarif yang berlaku 1 {monthLabel(period)}; listrik dan air dari meteran periode ini, ditambah bacaan bulan lalu yang belum tertagih.
          </p>
          {meta.warned > 0 && <p className="text-sm text-danger" role="alert">
            {meta.warned} unit belum lengkap meterannya. Bila tetap diterbitkan, pemakaiannya ikut tertagih bulan depan setelah meteran dicatat.
          </p>}
          <Form key={meta.dueDate} onSubmit={(form) => generate.mutate(form)} pending={generate.isPending} error={generate.error} disabled={!meta.ready}
            action={meta.ready ? `Terbitkan ${meta.ready} tagihan · ${rp(meta.total)}` : 'Tidak ada yang perlu diterbitkan'}>
            <label>Jatuh tempo<input name="dueDate" type="date" required min={today} defaultValue={meta.dueDate} /></label>
          </Form>
          {meta.noOwner > 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={(event) => setAll(event.target.checked)} />Tampilkan juga unit tanpa pemilik</label>}
          <DataTable rows={rows.map((row) => ({ ...row, id: row.unitId }))} empty="Belum ada unit berpemilik. Catat pemilik di menu Pemilik unit." columns={[
            { label: 'Unit', render: (row) => <><b>{row.unitNumber}</b><p className="text-xs text-muted">{row.areaM2} m²</p></> },
            { label: 'Pemilik', render: (row) => row.owner?.name ?? <span className="text-muted">—</span> },
            { label: 'Rincian', render: (row) => row.state === 'NO_OWNER' || row.state === 'ISSUED' ? <span className="text-xs text-muted">{row.state === 'ISSUED' ? 'Sudah ditagih untuk periode ini' : 'Tidak ditagih'}</span> : <>
              {row.lines.map((line, index) => <p key={index} className="text-xs">{line.description} · {rp(line.amount)}</p>)}
              {row.state === 'READY' && row.warnings.map((warning) => <p key={warning} className="text-xs text-danger">{warning}</p>)}
            </> },
            { label: 'Total', render: (row) => row.state === 'READY' ? <b>{rp(row.total)}</b> : '' },
            { label: 'Status', render: (row) => <><Chip color={DRAFT_STATE[row.state]?.color ?? '--gry'}>{DRAFT_STATE[row.state]?.label ?? row.state}</Chip>{row.invoiceNumber && <p className="text-xs text-muted">{row.invoiceNumber}</p>}</> },
          ]} />
        </>}
      </QueryState>
    </div>
  </Modal>;
}

type UnitOwnership = { id: string; number: string; owner: { name: string } | null };
function ManualDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const today = todayIn(user?.company?.timezone);
  const { propertyId, select } = usePropertyPicker();
  const units = useResource<UnitOwnership[]>(`/unit-ownerships?propertyId=${propertyId}`, !!propertyId);
  const [lines, setLines] = useState(1);
  const save = useWrite((form: FormData) => post<{ number: string }>('/building-invoices', {
    unitId: Text(form, 'unitId'), dueDate: Text(form, 'dueDate'), notes: Text(form, 'notes') || undefined,
    lines: Array.from({ length: lines }, (_, index) => ({ kind: Text(form, `kind${index}`), description: Text(form, `description${index}`), amount: NumberField(form, `amount${index}`) })),
  }), ({ data }) => { toast(`Tagihan ${data.number} diterbitkan`); onClose(); });
  return <Modal open title="Tagihan manual ke pemilik" onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Terbitkan tagihan">
      {select}
      <label>Unit<select name="unitId" required defaultValue="">
        <option value="" disabled>Pilih unit berpemilik</option>
        {units.data?.filter((row) => row.owner).map((row) => <option key={row.id} value={row.id}>{row.number} · {row.owner!.name}</option>)}
      </select></label>
      {Array.from({ length: lines }, (_, index) => <fieldset key={index} className="grid gap-3 md:col-span-2 md:grid-cols-[10rem_1fr_9rem]">
        <label>Jenis<select name={`kind${index}`} defaultValue="OTHER">
          {['OTHER', 'IPL', 'SERVICE_CHARGE', 'SINKING_FUND', 'ELECTRICITY', 'WATER'].map((kind) => <option key={kind} value={kind}>{FEE_KINDS[kind]}</option>)}
        </select></label>
        <label>Keterangan<input name={`description${index}`} required minLength={3} maxLength={200} placeholder="Mis. ganti kunci pintu, tunggakan IPL Okt" /></label>
        <label>Jumlah (Rp)<input name={`amount${index}`} type="number" required min={1} /></label>
      </fieldset>)}
      <div className="flex gap-2 md:col-span-2">
        {lines < 20 && <button type="button" className="btn s" onClick={() => setLines(lines + 1)}>Tambah baris</button>}
        {lines > 1 && <button type="button" className="btn s" onClick={() => setLines(lines - 1)}>Hapus baris terakhir</button>}
      </div>
      <label>Jatuh tempo<input name="dueDate" type="date" required min={today} defaultValue={today} /></label>
      <label>Catatan<input name="notes" maxLength={500} /></label>
    </Form>
  </Modal>;
}

function BillDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { can, user } = useAuth();
  const toast = useToast();
  const bill = useResource<BillDetail>(`/building-invoices/${id}`);
  const today = todayIn(user?.company?.timezone);
  const [picked, setMethod] = useState('BANK_TRANSFER');
  const { methods, method } = useReceiveMethods(picked);
  const [task, setTask] = useState<{ kind: 'cancel' } | { kind: 'void'; paymentId: string; receipt: string }>();
  const attempt = useRef<{ encoding: string; key: string } | undefined>(undefined);
  const pay = useWrite((form: FormData) => {
    const input = { amount: NumberField(form, 'amount'), method, reference: Text(form, 'reference'), paidAt: Text(form, 'paidAt') };
    const encoding = JSON.stringify(input);
    // Klik ulang dengan isian sama memakai kunci yang sama: tidak tercatat dua kali.
    if (attempt.current?.encoding !== encoding) attempt.current = { encoding, key: crypto.randomUUID() };
    return api<{ receiptNumber: string }>(`/building-invoices/${id}/payments`, { method: 'POST', headers: { 'Idempotency-Key': attempt.current.key }, body: encoding });
  }, ({ data }) => { attempt.current = undefined; toast(`Pembayaran dicatat · kwitansi ${data.receiptNumber}`); });
  const correct = useWrite((form: FormData) => task?.kind === 'void'
    ? post(`/building-payments/${task.paymentId}/void`, { reason: Text(form, 'reason') })
    : post(`/building-invoices/${id}/cancel`, { reason: Text(form, 'reason') }),
  () => { toast(task?.kind === 'void' ? 'Pembayaran dibatalkan' : 'Tagihan dibatalkan'); setTask(undefined); });
  const [adjusting, setAdjusting] = useState(false);
  const data = bill.data;
  const remaining = data ? data.total - data.paidAmount - data.creditedAmount : 0;
  const open = data && OPEN.includes(data.status);

  return <Modal open wide title={data ? `${data.number} · Unit ${data.unitNumber}` : 'Tagihan'} onClose={onClose}>
    <QueryState pending={bill.isPending} error={bill.error}>
      {data && <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip color={FINANCE_COLORS[data.status] ?? '--gry'}>{BILL_STATUS[data.status] ?? data.status}</Chip>
          <span className="text-sm text-muted">{data.propertyName} · {data.period ? `Periode ${monthLabel(data.period)}` : 'Tagihan manual'} · terbit {fd(data.issueDate, true)} oleh {data.createdByName} · jatuh tempo {fd(data.dueDate, true)}</span>
        </div>
        <p className="text-sm">Ditagihkan ke <b>{data.owner.name}</b> (<PhoneLink phone={data.owner.phone} />)</p>
        {data.cancelReason && <p className="text-sm text-danger">Dibatalkan: {data.cancelReason}</p>}
        <DataTable rows={data.lines} columns={[
          { label: 'Jenis', render: (row) => FEE_KINDS[row.kind] ?? row.kind },
          { label: 'Keterangan', render: (row) => row.description },
          { label: 'Jumlah', render: (row) => rp(row.amount) },
        ]} />
        <dl className="ml-auto grid max-w-xs grid-cols-2 gap-1 text-sm">
          <dt>Total</dt><dd className="m-0 text-right font-bold">{rp(data.total)}</dd>
          {data.creditedAmount > 0 && <><dt>Pengurangan tagihan</dt><dd className="m-0 text-right">− {rp(data.creditedAmount)}</dd></>}
          <dt>Sudah dibayar</dt><dd className="m-0 text-right">{rp(data.paidAmount)}</dd>
          {data.status !== 'CANCELLED' && <><dt className="font-bold">Sisa</dt><dd className="m-0 text-right font-bold">{rp(remaining)}</dd></>}
        </dl>
        {data.notes && <p className="text-sm text-muted">Catatan: {data.notes}</p>}
        <section>
          <h3 className="mb-2 font-bold">Pembayaran</h3>
          <DataTable rows={data.payments} empty="Belum ada pembayaran" columns={[
            { label: 'Kwitansi', render: (row) => <><b className={row.status === 'VOIDED' ? 'line-through' : ''}>{row.receiptNumber}</b><p className="text-xs text-muted">{row.reference}</p></> },
            { label: 'Tanggal', render: (row) => <>{fd(row.paidAt, true)}<p className="text-xs text-muted">{row.recordedByName}</p></> },
            { label: 'Jumlah', render: (row) => <>{rp(row.amount)}<p className="text-xs text-muted">{PAYMENT_METHODS[row.method] ?? CASHLESS[row.method] ?? row.method}</p></> },
            { label: 'Status', render: (row) => row.status === 'VOIDED'
              ? <><Chip color="--gry">Dibatalkan</Chip><p className="text-xs text-muted">{row.voidReason}{row.voidedByName && ` · ${row.voidedByName}`}</p></>
              : <Chip color="--grn">Diterima</Chip> },
            { label: 'Aksi', render: (row) => row.status === 'POSTED' && row.method !== 'OWNER_PAYOUT_OFFSET' && can('payment.verify') &&
              <button className="btn s d" onClick={() => { correct.reset(); setTask({ kind: 'void', paymentId: row.id, receipt: row.receiptNumber }); }}>Batalkan</button> },
          ]} />
        </section>
        {open && <PendingClaim invoiceId={id} />}
        {open && <section>
          <h3 className="mb-2 font-bold">Catat pembayaran</h3>
          <Form key={remaining} onSubmit={(form) => pay.mutate(form)} pending={pay.isPending} error={pay.error} action="Catat pembayaran">
            <label>Jumlah (Rp)<input name="amount" type="number" required min={1} max={remaining} defaultValue={remaining} /></label>
            <label>Tanggal bayar<input name="paidAt" type="date" required max={today} min={data.issueDate} defaultValue={today} /></label>
            <fieldset className="pay-methods md:col-span-2"><legend>Metode pembayaran</legend>
              {methods.map(([value, label]) => <label key={value} className={method === value ? 'on' : ''}>
                <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} />{label}
              </label>)}
            </fieldset>
            <label className="md:col-span-2">Referensi<input name="reference" maxLength={120} placeholder="Kosongkan untuk nomor otomatis, atau isi berita transfer" /></label>
          </Form>
        </section>}
        {open && <div className="flex flex-wrap gap-2">{can('ar.adjust') && <button className="btn s" onClick={() => setAdjusting(true)}>Kurangi tagihan</button>}
          {data.paidAmount === 0 && data.creditedAmount === 0 && <button className="btn s d" onClick={() => { correct.reset(); setTask({ kind: 'cancel' }); }}>Batalkan tagihan</button>}</div>}
        {adjusting && <AdjustDialog target={{ id, number: data.number, source: 'BUILDING', remaining }} onClose={() => setAdjusting(false)} />}
      </div>}
    </QueryState>
    <Modal open={!!task} title={task?.kind === 'void' ? `Batalkan pembayaran ${task.receipt}` : 'Batalkan tagihan'} onClose={() => { if (!correct.isPending) setTask(undefined); }}>
      <Form onSubmit={(form) => correct.mutate(form)} pending={correct.isPending} error={correct.error} action={task?.kind === 'void' ? 'Batalkan pembayaran' : 'Batalkan tagihan'}>
        <p className="text-sm text-muted md:col-span-2">{task?.kind === 'void'
          ? 'Sisa tagihan kembali terbuka. Nomor kwitansi tetap tercatat tetapi tidak berlaku.'
          : 'Angka meteran pada tagihan ini dilepas, sehingga bisa dikoreksi lalu ditagih ulang.'}</p>
        <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label>
      </Form>
    </Modal>
  </Modal>;
}

