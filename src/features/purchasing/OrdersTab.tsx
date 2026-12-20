'use client';

import { useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { Attachments, uploadAttachment } from '@/components/Attachments';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import type { Company } from '@/features/bookings/types';
import { CompanyBlock, docDate, fileTitle } from '@/features/print/documents';
import { usePrint } from '@/features/print/usePrint';
import { BillForm } from './BillsTab';
import type { PurchaseRequest } from './RequestsTab';
import { BILL_STATUS, BookSelect, COLORS, Decide, Facts, ITEM_KINDS, lineBody, LinesEditor, newLine, ORDER_STATUS, ReasonDialog, useOptions, type Ask, type Options } from './shared';

type Order = { id: string; number: string; vendorName: string; orderDate: string; expectedDate: string | null; total: number; status: string; statusNote: string | null; items: string; received: number; billed: number };
type Asset = { id: string; code: string; name: string; status: string; location: string };
export type OrderLine = { id: string; itemKind: string; description: string; qty: number; unit: string | null; unitPrice: number; amount: number; qtyReceived: number; qtyBilled: number; valueReceived: number; valueBilled: number; unitNumber: string | null; projectId: string | null; projectNumber: string | null; fundedBy: string };
export type OrderDetail = Omit<Order, 'items' | 'vendorName'> & {
  vendorId: string; vendor: { name: string; address: string | null; phone: string | null; paymentTermsDays: number }; property: { name: string; address: string | null }; book: string; terms: string | null; high: boolean; createdBy: string; createdByName: string | null; approvedByName: string | null;
  request: { number: string } | null; lines: OrderLine[]; bills: { id: string; number: string; total: number; status: string; billDate: string }[];
  receipts: { id: string; number: string; receivedDate: string; deliveryNoteNo: string | null; status: string; voidReason: string | null; receivedByName: string | null; lines: { id: string; poLineId: string; qty: number; qtyReturned: number; value: number; assets: Asset[] }[]; returns: { id: string; number: string; returnDate: string; reason: string }[] }[];
};

/** Pesanan ke vendor: dari persetujuan, barang datang, sampai retur. */
export function OrdersTab({ from, onFromClose }: { from?: PurchaseRequest; onFromClose: () => void }) {
  const { can } = useAuth();
  const filters = useFilters({});
  const list = useList<Order>(`/purchase-orders?${filters.params}`);
  const options = useOptions(can('purchase.order') || can('purchase.receive') || can('bill.manage'));
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const close = () => { setCreating(false); onFromClose(); };
  return <Card title="Pesanan pembelian (PO)" subtitle={options.data && `PO di atas ${rp(options.data.purchasing.approvalAbove)} perlu disetujui orang lain sebelum barang diterima.`}
    actions={can('purchase.order') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Buat PO</button>}>
    <ListFilters filters={filters} search="Nomor, vendor, atau barang" status={[['APPROVED,PARTIALLY_RECEIVED', 'Barang belum lengkap'], ...Object.entries(ORDER_STATUS)]} periodLabel="Tanggal" />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada PO" columns={[
        { label: 'PO', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{fd(row.orderDate, true)}</p></> },
        { label: 'Vendor', render: (row) => <>{row.vendorName}<p className="max-w-xs text-xs text-muted">{row.items}</p></> },
        { label: 'Nilai', render: (row) => <b className="tabular-nums">{rp(row.total)}</b> },
        { label: 'Datang / ditagih', render: (row) => <span className="tabular-nums">{row.received}% / {row.billed}%</span> },
        { label: 'Status', render: (row) => <><Chip color={COLORS[row.status]!}>{ORDER_STATUS[row.status]}</Chip>{row.statusNote && <p className="text-xs text-muted">{row.statusNote}</p>}</> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Buka</button> },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={creating || !!from} title={from ? `Buat PO dari ${from.number}` : 'Buat PO'} onClose={close}>
      <QueryState pending={options.isPending} error={options.error}>{options.data && <OrderForm key={from?.id ?? 'new'} options={options.data} from={from} onDone={(id) => { close(); setOpenId(id); }} />}</QueryState>
    </Modal>
    {openId && <OrderDialog id={openId} options={options.data} onClose={() => setOpenId(undefined)} />}
  </Card>;
}

function OrderForm({ options, from, onDone }: { options: Options; from?: PurchaseRequest; onDone: (id: string) => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const vendors = useResource<{ id: string; name: string }[]>('/vendors/options');
  const [propertyId, setPropertyId] = useState(from?.propertyId ?? options.properties[0]?.id ?? '');
  const [book, setBook] = useState(() => options.parts.find((part) => part.id === from?.items.find((item) => item.sparePartId)?.sparePartId)?.book ?? options.books[0] ?? 'OPERATOR');
  const [lines, setLines] = useState(() => from?.items.map((item) => newLine({
    itemKind: item.sparePartId ? 'INVENTORY' : 'EXPENSE', sparePartId: item.sparePartId ?? '', description: item.description, qty: String(item.qty), price: String(item.estUnitPrice || ''),
  })) ?? [newLine()]);
  const save = useWrite((form: FormData) => post<{ id: string; number: string; status: string }>('/purchase-orders', {
    vendorId: Text(form, 'vendorId'), propertyId, book, requestId: from?.id, orderDate: Text(form, 'orderDate'), expectedDate: Text(form, 'expectedDate') || undefined, terms: Text(form, 'terms') || undefined, clientRef: ref,
    lines: lines.map((line) => ({ ...lineBody(line, options.parts), unitPrice: Number(line.price) })),
  }), ({ data }) => { toast(data.status === 'APPROVED' ? `${data.number} berlaku, tinggal menunggu barang` : `${data.number} menunggu persetujuan`); onDone(data.id); });
  return <QueryState pending={vendors.isPending} error={vendors.error}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan PO" disabled={!vendors.data?.length}>
      <label className="md:col-span-2">Vendor<select name="vendorId" required defaultValue=""><option value="" disabled>{vendors.data?.length ? 'Pilih vendor' : 'Tambahkan vendor dulu di tab Vendor'}</option>{vendors.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label>Properti<select value={propertyId} disabled={!!from} onChange={(event) => { setPropertyId(event.target.value); setLines([newLine()]); }}>{options.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <BookSelect options={options} value={book} onChange={(value) => { setBook(value); setLines(lines.map((line) => ({ ...line, sparePartId: '', projectId: '', fundedBy: 'OPERATING' }))); }} />
      <label>Tanggal pesan<input name="orderDate" type="date" required max={options.today} defaultValue={options.today} /></label>
      <label>Perkiraan datang<input name="expectedDate" type="date" /></label>
      <LinesEditor lines={lines} onChange={setLines} options={options} propertyId={propertyId} book={book} />
      <p className="text-sm text-muted md:col-span-2">Tulis harga yang benar-benar dibayar, termasuk PPN.</p>
      <label className="md:col-span-2">Syarat & catatan untuk vendor<textarea name="terms" rows={2} maxLength={1000} placeholder="Mis. garansi 1 tahun, dikirim ke loading dock" /></label>
    </Form>
  </QueryState>;
}

function OrderDialog({ id, options, onClose }: { id: string; options?: Options; onClose: () => void }) {
  const { user, can } = useAuth();
  const detail = useResource<OrderDetail>(`/purchase-orders/${id}`);
  const company = useResource<Company>('/company/profile', can('purchase.order'));
  const printer = usePrint();
  const [action, setAction] = useState<'receive' | 'bill'>();
  const [returning, setReturning] = useState<string>();
  const [ask, setAsk] = useState<Ask>();
  const po = detail.data;
  const timeZone = user?.company?.timezone ?? 'Asia/Jakarta';
  const receipt = po?.receipts.find((row) => row.id === returning);
  const toReceive = po?.lines.some((line) => line.qtyReceived < line.qty);
  const toBill = po?.lines.some((line) => line.qtyReceived > line.qtyBilled);
  return <>
    <Modal open wide title={po ? `${po.number} · ${po.vendor.name}` : 'PO'} description={po && `${po.property.name} · ${fd(po.orderDate, true)}`} onClose={onClose}>
      <QueryState pending={detail.isPending} error={detail.error}>{po && <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip color={COLORS[po.status]!}>{ORDER_STATUS[po.status]}</Chip>
          <span className="flex-1" />
          {can('purchase.receive') && toReceive && ['APPROVED', 'PARTIALLY_RECEIVED'].includes(po.status) && <button className="btn p" onClick={() => setAction('receive')}>Barang datang</button>}
          {can('bill.manage') && toBill && <button className="btn p" onClick={() => setAction('bill')}>Catat tagihan</button>}
          {company.data && !['PENDING_APPROVAL', 'REJECTED', 'CANCELLED'].includes(po.status) && <button className="btn s" onClick={() => printer.print(<OrderDocument po={po} company={company.data!} timeZone={timeZone} />, 'A4', fileTitle(po.number))}><Printer size={15} aria-hidden />Cetak</button>}
          {can('purchase.order') && ['PENDING_APPROVAL', 'APPROVED'].includes(po.status) && <button className="btn s d" onClick={() => setAsk({ path: `/purchase-orders/${id}/cancel`, title: `Batalkan ${po.number}`, text: 'Permintaan pembeliannya kembali terbuka supaya bisa dibuatkan PO lain.', action: 'Batalkan PO', done: 'PO dibatalkan' })}>Batalkan</button>}
          {can('purchase.order') && po.status === 'PARTIALLY_RECEIVED' && <button className="btn s d" onClick={() => setAsk({ path: `/purchase-orders/${id}/close`, title: `Tutup ${po.number}`, text: 'Sisa barang dianggap tidak akan dikirim. Yang sudah datang tetap bisa ditagih.', action: 'Tutup PO', done: 'PO ditutup' })}>Tutup PO</button>}
        </div>
        {po.status === 'PENDING_APPROVAL' && po.createdBy !== user?.id && (po.high ? can('purchase.approve.high') : can('purchase.approve') || can('purchase.approve.high')) &&
          <Decide path={`/purchase-orders/${id}/decide`} approve="Setujui PO" note={<p>{po.createdByName} mengajukan PO senilai <b>{rp(po.total)}</b>.</p>} />}
        <DataTable rows={po.lines} columns={[
          { label: 'Barang / jasa', render: (line) => <>{line.description}<p className="text-xs text-muted">{[ITEM_KINDS[line.itemKind], line.unitNumber && `unit ${line.unitNumber}`, line.projectNumber && `proyek ${line.projectNumber}`, line.fundedBy === 'SINKING_FUND' && 'dana cadangan'].filter(Boolean).join(' · ')}</p></> },
          { label: 'Jumlah', render: (line) => `${line.qty} ${line.unit ?? ''}` }, { label: 'Harga satuan', render: (line) => rp(line.unitPrice) }, { label: 'Total', render: (line) => <b className="tabular-nums">{rp(line.amount)}</b> },
          { label: 'Datang', render: (line) => line.qtyReceived }, { label: 'Ditagih', render: (line) => line.qtyBilled },
        ]} />
        <Facts rows={[['Total PO', <b key="t">{rp(po.total)}</b>], ['Dibuat oleh', po.createdByName], ['Disetujui oleh', po.approvedByName], ['Dari permintaan', po.request?.number], ['Perkiraan datang', po.expectedDate && fd(po.expectedDate, true)], ['Catatan', po.terms], ['Alasan', po.statusNote]]} />
        {po.receipts.length > 0 && <section className="space-y-3"><h3>Barang datang</h3>
          {po.receipts.map((row) => <div key={row.id} className="space-y-3 rounded-panel border border-line p-4">
            <div className="flex flex-wrap items-center gap-2"><b>{row.number}</b><span className="text-sm text-muted">{fd(row.receivedDate, true)} · {row.receivedByName}{row.deliveryNoteNo && ` · surat jalan ${row.deliveryNoteNo}`}</span>
              {row.status === 'VOIDED' && <Chip color="--gry">Dibatalkan</Chip>}<span className="flex-1" />
              {row.status === 'POSTED' && can('purchase.receive') && <>
                <button className="btn s" onClick={() => setReturning(row.id)}>Retur</button>
                {!row.returns.length && <button className="btn s d" onClick={() => setAsk({ path: `/goods-receipts/${row.id}/void`, title: `Batalkan ${row.number}`, text: 'Untuk penerimaan yang salah catat. Stok dan kartu asetnya ikut dikeluarkan.', action: 'Batalkan penerimaan', done: 'Penerimaan dibatalkan' })}>Batalkan</button>}
              </>}
            </div>
            <ul className="text-sm">{row.lines.map((line) => <li key={line.id}>{po.lines.find((item) => item.id === line.poLineId)?.description} · {line.qty}{line.qtyReturned > 0 && ` (diretur ${line.qtyReturned})`}
              {line.assets.length > 0 && <span className="text-muted"> · aset {line.assets.map((asset) => asset.code).join(', ')}</span>}</li>)}</ul>
            {row.returns.map((item) => <p key={item.id} className="text-sm text-muted">Retur {item.number}, {fd(item.returnDate, true)}: {item.reason}</p>)}
            <Attachments ownerType="GOODS_RECEIPT" ownerId={row.id} addOnly readOnly={row.status === 'VOIDED'} heading="Foto barang & surat jalan" />
          </div>)}
        </section>}
        {po.bills.length > 0 && <section className="space-y-2"><h3>Tagihan</h3><ul className="text-sm">{po.bills.map((bill) => <li key={bill.id} className={bill.status === 'VOIDED' ? 'text-muted line-through' : ''}>{bill.number} · {fd(bill.billDate, true)} · {rp(bill.total)} · {BILL_STATUS[bill.status]}</li>)}</ul></section>}
      </div>}</QueryState>
    </Modal>
    <Modal side open={action === 'receive'} title="Catat barang datang" description={po?.number} onClose={() => setAction(undefined)}>
      {action === 'receive' && po && options && <ReceiveForm po={po} today={options.today} onDone={() => setAction(undefined)} />}
    </Modal>
    <Modal side open={action === 'bill'} title="Catat tagihan vendor" description={po?.number} onClose={() => setAction(undefined)}>
      {action === 'bill' && po && options && <BillForm options={options} po={po} onDone={() => setAction(undefined)} />}
    </Modal>
    <Modal side open={!!receipt} title={receipt && `Retur dari ${receipt.number}`} onClose={() => setReturning(undefined)}>
      {receipt && po && <ReturnForm po={po} receipt={receipt} today={options?.today} onDone={() => setReturning(undefined)} />}
    </Modal>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
    {printer.portal}
  </>;
}

function ReceiveForm({ po, today, onDone }: { po: OrderDetail; today: string; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const lines = po.lines.filter((line) => line.qtyReceived < line.qty).map((line) => ({ ...line, left: Math.round((line.qty - line.qtyReceived) * 100) / 100 }));
  const save = useWrite(async (form: FormData) => {
    const { data } = await post<{ id: string; number: string }>(`/purchase-orders/${po.id}/receipts`, {
      receivedDate: Text(form, 'receivedDate'), deliveryNoteNo: Text(form, 'deliveryNoteNo') || undefined, notes: Text(form, 'notes') || undefined, clientRef: ref,
      lines: lines.map((line) => ({ poLineId: line.id, qty: Number(Text(form, line.id)), location: Text(form, `loc-${line.id}`) || undefined })).filter((line) => line.qty > 0),
    });
    const file = form.get('photo');
    if (!(file instanceof File) || !file.size) return { data };
    // Penerimaan sudah tersimpan; foto yang gagal bisa ditambahkan dari detail PO.
    try { await uploadAttachment({ ownerType: 'GOODS_RECEIPT', ownerId: data.id }, 'PHOTO', file); return { data }; } catch (error) { return { data, failed: (error as Error).message }; }
  }, ({ data, failed }: { data: { number: string }; failed?: string }) => { toast(failed ? `${data.number} tercatat, tetapi foto gagal diunggah (${failed})` : `${data.number} tercatat`, !!failed); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan barang datang">
    <p className="text-sm text-muted md:col-span-2">Isi jumlah yang benar-benar datang. Tulis 0 untuk yang belum dikirim.</p>
    {lines.map((line) => <div key={line.id} className="grid gap-3 md:col-span-2 md:grid-cols-2">
      <label className={line.itemKind === 'ASSET' ? '' : 'md:col-span-2'}>{line.description} · sisa {line.left} {line.unit ?? ''}<input name={line.id} type="number" required min={0} max={line.left} step={line.itemKind === 'ASSET' ? 1 : 0.01} defaultValue={line.left} /></label>
      {line.itemKind === 'ASSET' && !line.unitNumber && <label>Ditaruh di<input name={`loc-${line.id}`} minLength={2} maxLength={150} placeholder="Gudang" /></label>}
    </div>)}
    <label>Tanggal datang<input name="receivedDate" type="date" required min={po.orderDate} max={today} defaultValue={today} /></label>
    <label>No. surat jalan<input name="deliveryNoteNo" maxLength={80} /></label>
    <label>Foto barang<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    <label>Catatan<input name="notes" maxLength={300} placeholder="Mis. satu kardus penyok" /></label>
  </Form>;
}

function ReturnForm({ po, receipt, today, onDone }: { po: OrderDetail; receipt: OrderDetail['receipts'][number]; today?: string; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const lines = receipt.lines.map((line) => ({ ...line, item: po.lines.find((row) => row.id === line.poLineId)!, left: Math.round((line.qty - line.qtyReturned) * 100) / 100 })).filter((line) => line.left > 0);
  const save = useWrite((form: FormData) => post<{ number: string; creditNote: string | null }>(`/goods-receipts/${receipt.id}/return`, {
    returnDate: Text(form, 'returnDate'), reason: Text(form, 'reason'), clientRef: ref,
    lines: lines.map((line) => { const assetIds = form.getAll(`a-${line.id}`).map(String); return line.item.itemKind === 'ASSET' ? { receiptLineId: line.id, qty: assetIds.length, assetIds } : { receiptLineId: line.id, qty: Number(Text(form, line.id)) }; }).filter((line) => line.qty > 0),
  }), ({ data }) => { toast(data.creditNote ? `${data.number} tercatat. Nota kredit ${data.creditNote} bisa dipotong saat membayar vendor.` : `${data.number} tercatat`); onDone(); });
  if (!lines.length) return <p>Semua barang dari penerimaan ini sudah diretur.</p>;
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan retur">
    {lines.map((line) => line.item.itemKind === 'ASSET'
      ? <div key={line.id} className="space-y-2 md:col-span-2"><p>{line.item.description}: pilih yang dikembalikan</p>{line.assets.filter((asset) => asset.status === 'ACTIVE').map((asset) => <label key={asset.id} className="flex items-center gap-2"><input type="checkbox" name={`a-${line.id}`} value={asset.id} />{asset.code} · {asset.location}</label>)}</div>
      : <label key={line.id} className="md:col-span-2">{line.item.description} · maksimal {line.left}<input name={line.id} type="number" required min={0} max={line.left} step={0.01} defaultValue={0} /></label>)}
    <label>Tanggal retur<input name="returnDate" type="date" required min={receipt.receivedDate} max={today} defaultValue={today} /></label>
    <label>Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. barang cacat" /></label>
    <p className="text-sm text-muted md:col-span-2">Barang yang sudah ditagih otomatis menjadi nota kredit dari vendor.</p>
  </Form>;
}

function OrderDocument({ po, company, timeZone }: { po: OrderDetail; company: Company; timeZone: string }) {
  return <article className="doc">
    <header className="head"><CompanyBlock company={company} /><div className="right"><h1>PURCHASE ORDER</h1><p><b>{po.number}</b></p><p className="muted">{docDate(po.orderDate, timeZone)}</p></div></header>
    <section className="cols">
      <div><p className="label">Kepada</p><p><b>{po.vendor.name}</b></p>{po.vendor.address && <p>{po.vendor.address}</p>}{po.vendor.phone && <p className="muted">{po.vendor.phone}</p>}</div>
      <div><p className="label">Kirim ke</p><p><b>{po.property.name}</b></p>{po.property.address && <p>{po.property.address}</p>}{po.expectedDate && <p className="muted">Paling lambat {docDate(po.expectedDate, timeZone)}</p>}</div>
    </section>
    <table><thead><tr><th>Barang / jasa</th><th className="num">Jumlah</th><th className="num">Harga satuan</th><th className="num">Total</th></tr></thead>
      <tbody>{po.lines.map((line) => <tr key={line.id}><td>{line.description}</td><td className="num">{line.qty} {line.unit}</td><td className="num">{rp(line.unitPrice)}</td><td className="num">{rp(line.amount)}</td></tr>)}</tbody></table>
    <table className="totals"><tbody><tr className="grand"><td>Total (termasuk PPN)</td><td className="num">{rp(po.total)}</td></tr></tbody></table>
    <p className="muted">Jatuh tempo pembayaran {po.vendor.paymentTermsDays} hari setelah tanggal tagihan. Cantumkan nomor PO ini di surat jalan dan tagihan.</p>
    {po.terms && <section><p className="label">Syarat & catatan</p><p className="whitespace-pre-line">{po.terms}</p></section>}
    <div className="sign"><div className="who"><p className="muted">Vendor</p><p className="line">{po.vendor.name}</p></div><div className="who"><p className="muted">Pemesan</p><p className="line">{po.approvedByName ?? po.createdByName}</p></div></div>
  </article>;
}
