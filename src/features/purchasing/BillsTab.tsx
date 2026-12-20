'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Attachments, uploadAttachment } from '@/components/Attachments';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { shiftDate } from '@/lib/period';
import { EXPENSE_CATEGORIES } from '@/features/building/labels';
import type { OrderDetail } from './OrdersTab';
import type { Vendor } from './VendorsTab';
import { includedTax, taxOn, useTaxCodes } from '@/features/accounting/tax';
import { BILL_STATUS, BookSelect, canCharge, canDefer, COLORS, Decide, Facts, lineBody, LinesEditor, lineTotal, newLine, PayFields, payBody, PURPOSES, ReasonDialog, useOptions, WHT, type Ask, type Options } from './shared';

export type Bill = {
  id: string; number: string; kind: string; vendorId: string; vendorName: string; poNumber: string | null; book: string; vendorInvoiceNo: string | null; billDate: string; dueDate: string; total: number; paidAmount: number; remaining: number;
  retentionAmount: number; retentionPaid: number; retentionDueDate: string | null; status: string; overdueDays: number; createdBy: string;
};
type BillDetail = Bill & {
  vendor: { name: string }; poId: string | null; subtotal: number; whtKind: string | null; whtAmount: number; advanceApplied: number; notes: string | null; voidReason: string | null; users: Record<string, string>; approvedBy: string | null;
  lines: { id: string; description: string; expenseCategory: string | null; unitNumber: string | null; qty: number; amount: number; grniValue: number; poLineId: string | null; poPrice: number | null; projectNumber: string | null; fundedBy: string; taxAmount: number; prepaidMonths: number | null }[];
  allocations: { id: string; amount: number; payment: { number: string; paymentDate: string; purpose: string; status: string } }[];
};

/** Tagihan vendor yang harus dibayar. Centang beberapa tagihan vendor yang sama untuk dibayar sekaligus. */
export function BillsTab() {
  const { can } = useAuth();
  const filters = useFilters({ status: 'POSTED,PARTIALLY_PAID,PENDING_APPROVAL' });
  const list = useList<Bill>(`/vendor-bills?${filters.params}`);
  const options = useOptions(can('bill.manage') || can('bill.pay'));
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const [picked, setPicked] = useState<Record<string, Bill>>({});
  const [paying, setPaying] = useState<{ purpose: 'BILL' | 'RETENTION'; bills: Bill[] }>();
  const chosen = Object.values(picked);
  const same = (row: Bill) => !chosen.length || (chosen[0]!.vendorId === row.vendorId && chosen[0]!.book === row.book);
  const net = chosen.reduce((sum, row) => sum + (row.kind === 'CREDIT_NOTE' ? -row.remaining : row.remaining), 0);
  return <Card title="Tagihan vendor" subtitle="Dari PO yang barangnya sudah datang, atau langsung untuk jasa dan utilitas."
    actions={can('bill.manage') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tagihan tanpa PO</button>}>
    <ListFilters filters={filters} search="Nomor, no. tagihan vendor, atau nama vendor" status={[['POSTED,PARTIALLY_PAID,PENDING_APPROVAL', 'Belum lunas'], ...Object.entries(BILL_STATUS)]} periodLabel="Tanggal" />
    {chosen.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-3 rounded-panel border border-line p-3">
      <span>{chosen.length} tagihan {chosen[0]!.vendorName} · <b>{rp(net)}</b></span>
      <button className="btn p" disabled={net < 0} onClick={() => setPaying({ purpose: 'BILL', bills: chosen })}>Bayar</button><button className="btn s" onClick={() => setPicked({})}>Batal pilih</button>
      {net < 0 && <span className="text-sm text-[var(--red)]">Nota kredit melebihi tagihan yang dipilih.</span>}
    </div>}
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada tagihan" columns={[
        ...(can('bill.pay') ? [{ label: 'Pilih', render: (row: Bill) => ['POSTED', 'PARTIALLY_PAID'].includes(row.status) ? <input type="checkbox" aria-label={`Pilih ${row.number}`} checked={!!picked[row.id]} disabled={!same(row)} title={same(row) ? undefined : 'Pilih tagihan dari vendor yang sama'}
          onChange={(event) => setPicked(({ [row.id]: _old, ...rest }) => (event.target.checked ? { ...rest, [row.id]: row } : rest))} /> : null }] : []),
        { label: 'Tagihan', render: (row) => <><b>{row.number}</b>{row.kind === 'CREDIT_NOTE' && <> <Chip color="--blu">Nota kredit</Chip></>}<p className="text-xs text-muted">{[row.vendorInvoiceNo, row.poNumber].filter(Boolean).join(' · ')}</p></> },
        { label: 'Vendor', render: (row) => row.vendorName },
        { label: 'Jatuh tempo', render: (row) => row.kind === 'CREDIT_NOTE' ? '–' : <>{fd(row.dueDate, true)}{row.overdueDays > 0 && <p className="text-xs text-[var(--red)]">lewat {row.overdueDays} hari</p>}</> },
        { label: 'Sisa', render: (row) => <><b className="tabular-nums">{rp(row.kind === 'CREDIT_NOTE' ? -row.remaining : row.remaining)}</b>{row.paidAmount > 0 && <p className="text-xs text-muted">dari {rp(row.total)}</p>}</> },
        { label: 'Status', render: (row) => <><Chip color={COLORS[row.status]!}>{row.kind === 'CREDIT_NOTE' && row.status === 'POSTED' ? 'Belum dipakai' : BILL_STATUS[row.status]}</Chip>
          {row.retentionAmount > row.retentionPaid && row.status !== 'VOIDED' && <p className="text-xs text-muted">retensi {rp(row.retentionAmount - row.retentionPaid)}</p>}</> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Buka</button> },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={creating} title="Catat tagihan tanpa PO" description="Untuk barang dari PO, buka PO-nya lalu klik Catat tagihan." onClose={() => setCreating(false)}>
      <QueryState pending={options.isPending} error={options.error}>{options.data && <BillForm options={options.data} onDone={() => setCreating(false)} />}</QueryState>
    </Modal>
    {openId && <BillDialog id={openId} onClose={() => setOpenId(undefined)} onPay={(purpose, bill) => { setOpenId(undefined); setPaying({ purpose, bills: [bill] }); }} />}
    <Modal side open={!!paying} title={paying && (paying.purpose === 'RETENTION' ? 'Cairkan retensi' : 'Bayar vendor')} description={paying?.bills[0]?.vendorName} onClose={() => setPaying(undefined)}>
      {paying && options.data && <PayForm options={options.data} {...paying} onDone={() => { setPaying(undefined); setPicked({}); }} />}
    </Modal>
  </Card>;
}

function BillDialog({ id, onClose, onPay }: { id: string; onClose: () => void; onPay: (purpose: 'BILL' | 'RETENTION', bill: Bill) => void }) {
  const { user, can } = useAuth();
  const detail = useResource<BillDetail>(`/vendor-bills/${id}`);
  const [ask, setAsk] = useState<Ask>();
  const bill = detail.data;
  const payable = bill && { ...bill, vendorName: bill.vendor.name, remaining: bill.total - bill.paidAmount };
  return <>
    <Modal open wide title={bill ? `${bill.number} · ${bill.vendor.name}` : 'Tagihan'} description={bill && [bill.vendorInvoiceNo && `No. vendor ${bill.vendorInvoiceNo}`, bill.poNumber, fd(bill.billDate, true)].filter(Boolean).join(' · ')} onClose={onClose}>
      <QueryState pending={detail.isPending} error={detail.error}>{bill && payable && <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2"><Chip color={COLORS[bill.status]!}>{BILL_STATUS[bill.status]}</Chip><span className="flex-1" />
          {can('bill.pay') && bill.kind === 'BILL' && ['POSTED', 'PARTIALLY_PAID'].includes(bill.status) && <button className="btn p" onClick={() => onPay('BILL', payable)}>Bayar</button>}
          {can('bill.pay') && ['POSTED', 'PARTIALLY_PAID', 'PAID'].includes(bill.status) && bill.retentionAmount > bill.retentionPaid && <button className="btn s" onClick={() => onPay('RETENTION', payable)}>Cairkan retensi</button>}
          {can('bill.manage') && bill.kind === 'BILL' && bill.status !== 'VOIDED' && !bill.paidAmount && !bill.retentionPaid && <button className="btn s d" onClick={() => setAsk({ path: `/vendor-bills/${id}/void`, title: `Batalkan ${bill.number}`, text: 'Jurnalnya dibalik. Barang dari PO kembali berstatus belum ditagih.', action: 'Batalkan tagihan', done: 'Tagihan dibatalkan' })}>Batalkan</button>}
        </div>
        {bill.status === 'PENDING_APPROVAL' && bill.createdBy !== user?.id && (can('purchase.approve') || can('purchase.approve.high')) && <Decide path={`/vendor-bills/${id}/decide`} approve="Setujui tagihan"
          note={<p>{bill.poId ? 'Harganya lebih tinggi dari PO. Bandingkan kolom harga di bawah.' : 'Tagihan tanpa PO di atas batas persetujuan.'}</p>} />}
        <DataTable rows={bill.lines} empty="Nota kredit dari retur barang" columns={[
          { label: 'Keterangan', render: (line) => <>{line.description}<p className="text-xs text-muted">{[line.expenseCategory && EXPENSE_CATEGORIES[line.expenseCategory], line.unitNumber && `unit ${line.unitNumber}`, line.projectNumber && `proyek ${line.projectNumber}`, line.fundedBy === 'SINKING_FUND' && 'dana cadangan', line.prepaidMonths && `dibagi ${line.prepaidMonths} bulan`].filter(Boolean).join(' · ')}</p></> },
          { label: 'Jumlah', render: (line) => line.qty }, { label: 'Nilai PO', render: (line) => (line.poPrice === null ? '–' : rp(line.poPrice * line.qty)) }, { label: 'Ditagih', render: (line) => <b className="tabular-nums">{rp(line.amount)}</b> },
        ]} />
        <Facts rows={[['Subtotal', rp(bill.subtotal)], ['Termasuk PPN', bill.lines.some((line) => line.taxAmount > 0) && rp(bill.lines.reduce((sum, line) => sum + line.taxAmount, 0))], [bill.whtKind ? `Dipotong ${WHT[bill.whtKind]}` : 'PPh', bill.whtAmount > 0 && `− ${rp(bill.whtAmount)}`], ['Retensi', bill.retentionAmount > 0 && `− ${rp(bill.retentionAmount)}${bill.retentionDueDate ? ` (cair ${fd(bill.retentionDueDate, true)})` : ''}`],
          ['Uang muka', bill.advanceApplied > 0 && `− ${rp(bill.advanceApplied)}`], ['Harus dibayar', <b key="t">{rp(bill.total)}</b>], ['Sudah dibayar', rp(bill.paidAmount)], ['Jatuh tempo', fd(bill.dueDate, true)], ['Dicatat oleh', bill.users[bill.createdBy]], ['Disetujui oleh', bill.approvedBy && bill.users[bill.approvedBy]], ['Catatan', bill.notes], ['Alasan batal', bill.voidReason]]} />
        {bill.allocations.length > 0 && <section><h3>Pembayaran</h3><ul className="text-sm">{bill.allocations.map((row) => <li key={row.id} className={row.payment.status === 'VOIDED' ? 'line-through' : ''}>{row.payment.number} · {fd(row.payment.paymentDate, true)} · {PURPOSES[row.payment.purpose]} · {rp(row.amount)}</li>)}</ul></section>}
        {bill.kind === 'BILL' && <Attachments ownerType="VENDOR_BILL" ownerId={id} addOnly readOnly={bill.status === 'VOIDED'} heading="Tagihan dari vendor" />}
      </div>}</QueryState>
    </Modal>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </>;
}

/** Form tagihan. Dengan `po`, barisnya barang yang sudah datang dan belum ditagih. */
export function BillForm({ options, po, onDone }: { options: Options; po?: OrderDetail; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const vendors = useResource<{ id: string; name: string; paymentTermsDays: number }[]>('/vendors/options', !po);
  const [vendorId, setVendorId] = useState(po?.vendorId ?? '');
  const vendor = useResource<Vendor>(`/vendors/${vendorId}`, !!vendorId);
  const [propertyId, setPropertyId] = useState('');
  const [book, setBook] = useState(options.books[0] ?? 'OPERATOR');
  const [billDate, setBillDate] = useState(options.today);
  const open = (po?.lines ?? []).map((line) => ({ ...line, left: Math.round((line.qtyReceived - line.qtyBilled) * 100) / 100 })).filter((line) => line.left > 0);
  const [rows, setRows] = useState<Record<string, { qty: string; amount: string; months: string }>>(() => Object.fromEntries(open.map((line) => [line.id, { qty: String(line.left), amount: String(Math.round(line.left * line.unitPrice)), months: '' }])));
  const [extra, setExtra] = useState(() => (po ? [] : [newLine({ itemKind: 'EXPENSE' })]));
  const [cut, setCut] = useState({ whtKind: '', whtAmount: '', retentionAmount: '', retentionDueDate: '', advanceApplied: '' });
  // Retensi yang disepakati di proyek: dihitung dari nilai tagihan, cair setelah masa pemeliharaan.
  const project = options.projects.find((row) => row.retentionPct > 0 && (extra.some((line) => line.itemKind === 'PROJECT' && line.projectId === row.id) || open.some((line) => line.projectId === row.id && Number(rows[line.id]!.qty) > 0)));
  const subtotal = Object.values(rows).reduce((sum, row) => sum + (Number(row.qty) > 0 ? Number(row.amount) : 0), 0) + extra.reduce((sum, line) => sum + lineTotal(line, true), 0);
  const codes = useTaxCodes().data?.codes.filter((row) => row.isActive) ?? [];
  const vatCodes = codes.filter((row) => row.kind === 'VAT_IN');
  // Nominal dihitung dari tarif; bisa ditimpa bila faktur pajaknya berbeda beberapa rupiah.
  const [vat, setVat] = useState({ codeId: '', amount: '' });
  const vatAmount = vat.codeId ? Number(vat.amount || includedTax(subtotal, vatCodes.find((row) => row.id === vat.codeId))) : 0;
  const whtCode = codes.find((row) => row.kind === cut.whtKind);
  const whtAmount = cut.whtKind ? Number(cut.whtAmount || taxOn(subtotal - vatAmount, whtCode)) : 0;
  const total = subtotal - whtAmount - Number(cut.retentionAmount) - Number(cut.advanceApplied);
  const save = useWrite(async (form: FormData) => {
    const lines: { amount: number }[] = [
      ...open.filter((line) => Number(rows[line.id]!.qty) > 0).map((line) => ({ poLineId: line.id, description: line.description, qty: Number(rows[line.id]!.qty), amount: Number(rows[line.id]!.amount), prepaidMonths: Number(rows[line.id]!.months) || undefined })),
      ...extra.map((line) => { const { itemKind: _kind, ...body } = lineBody(line, []); return { ...body, qty: 1, amount: Number(line.price), prepaidMonths: (canDefer(line) && Number(line.months)) || undefined, chargeToOwner: canCharge(line, book) && line.toOwner }; }),
    ];
    // PPN dibagi ke baris menurut nilainya, tanpa selisih pembulatan.
    let before = 0;
    const share = (value: number) => Math.round((vatAmount * value) / (subtotal || 1));
    const taxed = lines.map((line) => { const taxAmount = share(before + line.amount) - share(before); before += line.amount; return taxAmount > 0 ? { ...line, taxCodeId: vat.codeId, taxAmount } : line; });
    const { data } = await post<{ id: string; number: string; status: string }>('/vendor-bills', {
      vendorId, poId: po?.id, propertyId: propertyId || undefined, book: po ? undefined : book, vendorInvoiceNo: Text(form, 'vendorInvoiceNo') || undefined, billDate, dueDate: Text(form, 'dueDate') || undefined, notes: Text(form, 'notes') || undefined, clientRef: ref,
      whtKind: cut.whtKind || undefined, whtAmount, retentionAmount: Number(cut.retentionAmount), retentionDueDate: Number(cut.retentionAmount) > 0 ? cut.retentionDueDate : undefined, advanceApplied: Number(cut.advanceApplied),
      lines: taxed,
    });
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) return { data };
    try { await uploadAttachment({ ownerType: 'VENDOR_BILL', ownerId: data.id }, 'DOCUMENT', file); return { data }; } catch (error) { return { data, failed: (error as Error).message }; }
  }, ({ data, failed }: { data: { number: string; status: string }; failed?: string }) => {
    toast(failed ? `${data.number} tercatat, tetapi filenya gagal diunggah (${failed})` : data.status === 'PENDING_APPROVAL' ? `${data.number} menunggu persetujuan` : `${data.number} tercatat`, !!failed); onDone();
  });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? vendors.error} action="Simpan tagihan" disabled={total < 0}>
    {!po && <>
      <label className="md:col-span-2">Vendor<select required value={vendorId} onChange={(event) => setVendorId(event.target.value)}><option value="" disabled>{vendors.data?.length === 0 ? 'Tambahkan vendor dulu di tab Vendor' : 'Pilih vendor'}</option>{vendors.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label>Properti<select value={propertyId} onChange={(event) => setPropertyId(event.target.value)}><option value="">Umum / semua properti</option>{options.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <BookSelect options={options} value={book} onChange={setBook} />
    </>}
    <label>No. tagihan vendor<input name="vendorInvoiceNo" maxLength={80} placeholder="Sesuai tagihan" /></label>
    <label>Tanggal tagihan<input type="date" required max={options.today} value={billDate} onChange={(event) => setBillDate(event.target.value)} /></label>
    <label>Jatuh tempo<input key={`${vendor.data?.id}-${billDate}`} name="dueDate" type="date" min={billDate} defaultValue={vendor.data && billDate ? shiftDate(billDate, vendor.data.paymentTermsDays) : ''} /></label>
    <label>File tagihan<input name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
    {open.map((line) => <div key={line.id} className="grid gap-3 rounded-panel border border-line p-3 md:col-span-2 md:grid-cols-2">
      <b className="md:col-span-2">{line.description}</b>
      <label>Jumlah ditagih (maks. {line.left})<input type="number" required min={0} max={line.left} step={0.01} value={rows[line.id]!.qty} onChange={(event) => setRows({ ...rows, [line.id]: { ...rows[line.id]!, qty: event.target.value, amount: String(Math.round(Number(event.target.value) * line.unitPrice)) } })} /></label>
      <label>Nilai di tagihan (Rp)<input type="number" required min={0} value={rows[line.id]!.amount} onChange={(event) => setRows({ ...rows, [line.id]: { ...rows[line.id]!, amount: event.target.value } })} /></label>
      {canDefer(line) && <label>Untuk berapa bulan<input type="number" min={2} max={120} placeholder="Kosongkan bila hanya bulan ini" value={rows[line.id]!.months} onChange={(event) => setRows({ ...rows, [line.id]: { ...rows[line.id]!, months: event.target.value } })} /></label>}
    </div>)}
    {extra.length > 0 && <LinesEditor lines={extra} onChange={setExtra} options={options} propertyId={propertyId} book={book} kinds={['EXPENSE', 'PROJECT']} total />}
    {po && !extra.length && <button type="button" className="btn s w-max" onClick={() => setExtra([newLine({ itemKind: 'EXPENSE' })])}><Plus size={15} aria-hidden />Tambah ongkir / biaya lain</button>}
    {vatCodes.length > 0 && <label>PPN di tagihan ini<select value={vat.codeId} onChange={(event) => setVat({ codeId: event.target.value, amount: '' })}><option value="">Tidak ada / tidak dikreditkan</option>{vatCodes.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</select></label>}
    {vat.codeId && <label>PPN di dalam harga (Rp)<input type="number" required min={1} max={subtotal} value={vat.amount || vatAmount || ''} onChange={(event) => setVat({ ...vat, amount: event.target.value })} /></label>}
    {project && !Number(cut.retentionAmount) && <p className="flex flex-wrap items-center gap-3 text-sm md:col-span-2">Proyek {project.number} memakai retensi {project.retentionPct}%.
      <button type="button" className="btn s" onClick={() => setCut({ ...cut, retentionAmount: String(Math.round(subtotal * project.retentionPct / 100)), retentionDueDate: shiftDate([project.actualEnd ?? project.plannedEnd, billDate].sort()[1]!, project.maintenanceDays) })}>Tahan {rp(Math.round(subtotal * project.retentionPct / 100))}</button></p>}
    <details open={Number(cut.retentionAmount) > 0 || undefined} className="space-y-3 md:col-span-2"><summary className="cursor-pointer font-semibold">Potongan: PPh, retensi, uang muka</summary>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <label>PPh yang dipotong<select value={cut.whtKind} onChange={(event) => setCut({ ...cut, whtKind: event.target.value, whtAmount: '' })}><option value="">Tidak ada</option>{Object.entries(WHT).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {cut.whtKind && <label>Nominal PPh (Rp)<input type="number" required min={1} value={cut.whtAmount || whtAmount || ''} onChange={(event) => setCut({ ...cut, whtAmount: event.target.value })} /></label>}
        <label>Retensi ditahan (Rp)<input type="number" min={0} value={cut.retentionAmount} onChange={(event) => setCut({ ...cut, retentionAmount: event.target.value })} /></label>
        {Number(cut.retentionAmount) > 0 && <label>Retensi cair tanggal<input type="date" required min={billDate} value={cut.retentionDueDate} onChange={(event) => setCut({ ...cut, retentionDueDate: event.target.value })} /></label>}
        <label>Potong uang muka (Rp){vendor.data && ` · tersisa ${rp(vendor.data.advance)}`}<input type="number" min={0} max={vendor.data?.advance ?? 0} value={cut.advanceApplied} onChange={(event) => setCut({ ...cut, advanceApplied: event.target.value })} /></label>
      </div></details>
    <label className="md:col-span-2">Catatan<input name="notes" maxLength={300} /></label>
    <p className="md:col-span-2">Harus dibayar <b className="tabular-nums">{rp(total)}</b>{total !== subtotal && <span className="text-sm text-muted"> dari tagihan {rp(subtotal)}</span>}</p>
  </Form>;
}

function PayForm({ options, purpose, bills, onDone }: { options: Options; purpose: 'BILL' | 'RETENTION'; bills: Bill[]; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const left = (bill: Bill) => (purpose === 'RETENTION' ? bill.retentionAmount - bill.retentionPaid : bill.remaining);
  const [amounts, setAmounts] = useState<Record<string, string>>(() => Object.fromEntries(bills.map((bill) => [bill.id, String(left(bill))])));
  const net = bills.reduce((sum, bill) => sum + Number(amounts[bill.id]) * (bill.kind === 'CREDIT_NOTE' ? -1 : 1), 0);
  const save = useWrite((form: FormData) => post<{ number: string }>('/vendor-payments', { vendorId: bills[0]!.vendorId, purpose, ...payBody(form), clientRef: ref, bills: bills.map((bill) => ({ billId: bill.id, amount: Number(amounts[bill.id]) })).filter((row) => row.amount > 0) }),
    ({ data }) => { toast(`Pembayaran ${data.number} tercatat`); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan pembayaran" disabled={net < 0}>
    {bills.map((bill) => <label key={bill.id} className="md:col-span-2">{bill.number}{bill.kind === 'CREDIT_NOTE' ? ' (nota kredit, mengurangi)' : ''} · sisa {rp(left(bill))}
      <input type="number" required min={0} max={left(bill)} value={amounts[bill.id]} onChange={(event) => setAmounts({ ...amounts, [bill.id]: event.target.value })} /></label>)}
    <p className="md:col-span-2">Uang keluar <b className="tabular-nums">{rp(net)}</b></p>
    <PayFields options={options} />
  </Form>;
}

/** Uang muka ke vendor sebelum barang atau tagihannya datang. */
export function AdvancePaymentForm({ options, vendor, onDone }: { options: Options; vendor: Vendor; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const [book, setBook] = useState(options.books[0] ?? 'OPERATOR');
  const projects = options.projects.filter((row) => row.book === book && (!row.contractorVendorId || row.contractorVendorId === vendor.id));
  const [projectId, setProjectId] = useState('');
  const save = useWrite((form: FormData) => post<{ number: string }>('/vendor-payments', { vendorId: vendor.id, purpose: 'ADVANCE', book, projectId: projectId || undefined, amount: NumberField(form, 'amount'), notes: Text(form, 'notes') || undefined, ...payBody(form), clientRef: ref }), ({ data }) => { toast(`Uang muka ${data.number} tercatat`); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan uang muka">
    <label>Jumlah (Rp)<input name="amount" type="number" required min={1} /></label><BookSelect options={options} value={book} onChange={(value) => { setBook(value); setProjectId(''); }} />
    {projects.length > 0 && <label>Untuk proyek<select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">Bukan untuk proyek</option>{projects.map((row) => <option key={row.id} value={row.id}>{row.number} · {row.name}</option>)}</select></label>}<PayFields options={options} />
    <label className="md:col-span-2">Catatan<input name="notes" maxLength={300} placeholder="Mis. DP 30% PO-2026-0012" /></label>
    <p className="text-sm text-muted md:col-span-2">Uang muka dipotong saat Anda mencatat tagihannya, di bagian Potongan.</p>
  </Form>;
}
