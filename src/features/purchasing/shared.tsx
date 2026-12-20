'use client';

import { useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal, useToast } from '@/components/ui';
import { Form, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { rp } from '@/lib/format';
import { ASSET_CATEGORIES } from '@/features/assets/labels';
import { EXPENSE_CATEGORIES } from '@/features/building/labels';
import { PAYMENT_METHODS } from '@/features/finance/labels';

export interface Part { id: string; name: string; sku: string; unit: string; kind: string; book: string; propertyId: string; unitCost: number; stockQty: number; minStock: number }
export interface ProjectOption { id: string; number: string; name: string; propertyId: string; unitId: string | null; book: string; fundedBy: string; contractorVendorId: string | null; retentionPct: number; maintenanceDays: number; plannedEnd: string; actualEnd: string | null; status: string }
export interface Options {
  today: string; estateName: string | null; books: string[]; properties: { id: string; name: string }[]; units: { id: string; number: string; propertyId: string }[];
  unitTypes: { id: string; name: string; propertyId: string }[]; parts: Part[]; cash: { id: string; name: string; kind: string; restrictedFor: string | null }[]; projects: ProjectOption[]; assets: { capitalizeAbove: number; usefulLife: Record<string, number> };
  purchasing: { approvalAbove: number; highAbove: number; billTolerancePct: number; advanceDueDays: number; receiptAbove: number };
}
export const useOptions = (enabled = true) => useResource<Options>('/purchasing/options', enabled);

export const ITEM_KINDS: Record<string, string> = { INVENTORY: 'Barang gudang', ASSET: 'Aset / furnitur', EXPENSE: 'Jasa / biaya', PROJECT: 'Belanja proyek' };
export const FUNDS: Record<string, string> = { OPERATING: 'Operasional', SINKING_FUND: 'Dana cadangan (sinking fund)' };
export const REQUEST_STATUS: Record<string, string> = { SUBMITTED: 'Menunggu persetujuan', APPROVED: 'Disetujui', ORDERED: 'Sudah dipesan', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan' };
export const ORDER_STATUS: Record<string, string> = { PENDING_APPROVAL: 'Menunggu persetujuan', APPROVED: 'Menunggu barang', PARTIALLY_RECEIVED: 'Datang sebagian', RECEIVED: 'Sudah datang semua', CLOSED: 'Ditutup', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan' };
export const BILL_STATUS: Record<string, string> = { PENDING_APPROVAL: 'Menunggu persetujuan', POSTED: 'Belum dibayar', PARTIALLY_PAID: 'Dibayar sebagian', PAID: 'Lunas', VOIDED: 'Dibatalkan' };
export const PURPOSES: Record<string, string> = { BILL: 'Bayar tagihan', ADVANCE: 'Uang muka', RETENTION: 'Cairkan retensi' };
export const VENDOR_CATEGORIES: Record<string, string> = { CONTRACTOR: 'Kontraktor', MATERIAL: 'Material', FURNITURE: 'Furnitur', ELECTRONIC: 'Elektronik', UTILITY: 'Utilitas', SERVICE: 'Jasa', OTHER: 'Lainnya' };
export const WHT: Record<string, string> = { WHT_23: 'PPh 23 (jasa)', WHT_4_2: 'PPh 4(2) (konstruksi, sewa)' };
export const COLORS: Record<string, string> = {
  SUBMITTED: '--amb', PENDING_APPROVAL: '--amb', REQUESTED: '--amb', APPROVED: '--blu', ORDERED: '--grn', PARTIALLY_RECEIVED: '--blu', RECEIVED: '--grn', CLOSED: '--gry',
  POSTED: '--amb', PARTIALLY_PAID: '--blu', PAID: '--grn', DISBURSED: '--blu', SETTLED: '--grn', REJECTED: '--red', CANCELLED: '--gry', VOIDED: '--gry',
};

export interface Line { key: number; itemKind: string; sparePartId: string; assetCategory: string; expenseCategory: string; unitId: string; projectId: string; fundedBy: string; description: string; qty: string; price: string; months: string; toOwner: boolean }
let seq = 0;
export const newLine = (data: Partial<Line> = {}): Line => ({ key: ++seq, itemKind: 'INVENTORY', sparePartId: '', assetCategory: '', expenseCategory: '', unitId: '', projectId: '', fundedBy: 'OPERATING', description: '', qty: '1', price: '', months: '', toOwner: false, ...data });
/** Biaya operasional boleh dibagi ke beberapa bulan (biaya dibayar di muka). */
export const canDefer = (line: { itemKind: string; fundedBy: string }) => line.itemKind === 'EXPENSE' && line.fundedBy !== 'SINKING_FUND';
/** Biaya biasa di satu unit, buku Operator, boleh ditagihkan ke pemilik unitnya. */
export const canCharge = (line: { itemKind: string; unitId: string; fundedBy: string; months?: string }, book: string) => line.itemKind === 'EXPENSE' && !!line.unitId && line.fundedBy !== 'SINKING_FUND' && book === 'OPERATOR' && !line.months;
/** Nilai baris. `total` = harga yang diisi adalah jumlah nota, bukan harga satuan. */
export const lineTotal = (line: Line, total = false) => Math.round(Number(line.price || 0) * (total ? 1 : Number(line.qty || 0)));
/** Baris untuk API; isian jenis lain tidak dikirim. */
export const lineBody = (line: Line, parts: Part[]) => ({
  itemKind: line.itemKind, unitId: ['ASSET', 'EXPENSE'].includes(line.itemKind) && line.unitId || undefined, qty: Number(line.qty),
  projectId: ['ASSET', 'PROJECT'].includes(line.itemKind) && line.projectId || undefined, fundedBy: line.itemKind === 'EXPENSE' || (line.itemKind === 'ASSET' && !line.projectId) ? line.fundedBy : 'OPERATING',
  ...(line.itemKind === 'INVENTORY' ? { sparePartId: line.sparePartId } : line.itemKind === 'ASSET' ? { assetCategory: line.assetCategory } : line.itemKind === 'EXPENSE' ? { expenseCategory: line.expenseCategory } : {}),
  description: line.description.trim() || parts.find((part) => part.id === line.sparePartId)?.name || '',
});

/** Daftar barang/jasa yang dibeli. `kinds` membatasi jenisnya, `total` = kolom harga berisi jumlah nota. */
export function LinesEditor({ lines, onChange, options, propertyId, book, kinds: allowed = ['INVENTORY', 'ASSET', 'EXPENSE', 'PROJECT'], total = false }: {
  lines: Line[]; onChange: (lines: Line[]) => void; options: Options; propertyId: string; book: string; kinds?: string[]; total?: boolean;
}) {
  const set = (key: number, change: Partial<Line>) => onChange(lines.map((line) => (line.key === key ? { ...line, ...change } : line)));
  const parts = options.parts.filter((part) => part.propertyId === propertyId && part.book === book);
  const units = options.units.filter((unit) => !propertyId || unit.propertyId === propertyId);
  const projects = options.projects.filter((project) => (!propertyId || project.propertyId === propertyId) && project.book === book);
  const kinds = allowed.filter((kind) => kind !== 'PROJECT' || projects.length > 0);
  // Dana cadangan milik penghuni: pada pembukuan terpisah hanya dicatat di buku Pengelola gedung.
  const fund = options.books.length < 2 || book === 'ESTATE';
  return <div className="space-y-3 md:col-span-2">
    {lines.map((line, index) => <div key={line.key} className="grid gap-3 rounded-panel border border-line p-3 md:grid-cols-2">
      <div className="flex items-center justify-between md:col-span-2"><b>Baris {index + 1}</b>
        {lines.length > 1 && <button type="button" className="ib" aria-label={`Hapus baris ${index + 1}`} onClick={() => onChange(lines.filter((item) => item.key !== line.key))}><Trash2 size={15} /></button>}</div>
      {kinds.length > 1 && <label>Jenis<select value={line.itemKind} onChange={(event) => set(line.key, { itemKind: event.target.value })}>
        {kinds.map((kind) => <option key={kind} value={kind}>{ITEM_KINDS[kind]}</option>)}
      </select></label>}
      {line.itemKind === 'INVENTORY' && <label>Barang<select required value={line.sparePartId} onChange={(event) => {
        const part = parts.find((item) => item.id === event.target.value);
        set(line.key, { sparePartId: event.target.value, description: part?.name ?? '', ...(part && !total && !line.price ? { price: String(part.unitCost || '') } : {}) });
      }}>
        <option value="" disabled>{parts.length ? 'Pilih barang' : 'Belum ada barang di gudang ini'}</option>
        {parts.map((part) => <option key={part.id} value={part.id}>{part.name} · stok {part.stockQty} {part.unit}</option>)}
      </select></label>}
      {line.itemKind === 'ASSET' && <label>Kategori aset<select required value={line.assetCategory} onChange={(event) => set(line.key, { assetCategory: event.target.value })}>
        <option value="" disabled>Pilih kategori</option>{Object.entries(ASSET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>}
      {line.itemKind === 'EXPENSE' && <label>Kategori biaya<select required value={line.expenseCategory} onChange={(event) => set(line.key, { expenseCategory: event.target.value })}>
        <option value="" disabled>Pilih kategori</option>{Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>}
      {(line.itemKind === 'PROJECT' || (line.itemKind === 'ASSET' && allowed.includes('PROJECT') && projects.length > 0)) && <label>Proyek<select required={line.itemKind === 'PROJECT'} value={line.projectId} onChange={(event) => set(line.key, { projectId: event.target.value })}>
        <option value="" disabled={line.itemKind === 'PROJECT'}>{line.itemKind === 'PROJECT' ? 'Pilih proyek' : 'Bukan untuk proyek'}</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.number} · {project.name}</option>)}
      </select></label>}
      {line.itemKind !== 'INVENTORY' && <>
        <label className="md:col-span-2">{line.itemKind === 'ASSET' ? 'Nama barang' : 'Keterangan'}<input required minLength={2} maxLength={200} value={line.description} onChange={(event) => set(line.key, { description: event.target.value })} placeholder={line.itemKind === 'ASSET' ? 'Mis. Sofa lobi 3 dudukan' : line.itemKind === 'PROJECT' ? 'Mis. Termin 1 borongan' : 'Mis. Jasa cuci AC'} /></label>
        {line.itemKind !== 'PROJECT' && <label>Untuk unit<select value={line.unitId} onChange={(event) => set(line.key, { unitId: event.target.value })}>
          <option value="">Area umum / tidak khusus</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}
        </select></label>}
        {fund && line.itemKind !== 'PROJECT' && !line.projectId && <label>Dibiayai dari<select value={line.fundedBy} onChange={(event) => set(line.key, { fundedBy: event.target.value })}>
          {Object.entries(FUNDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>}
      </>}
      {!(total && ['EXPENSE', 'PROJECT'].includes(line.itemKind)) && <label>Jumlah<input type="number" required min={line.itemKind === 'ASSET' ? 1 : 0.01} step={line.itemKind === 'ASSET' ? 1 : 0.01} value={line.qty} onChange={(event) => set(line.key, { qty: event.target.value })} /></label>}
      <label>{total ? 'Total harga (Rp)' : 'Harga satuan (Rp)'}<input type="number" required min={total ? 1 : 0} value={line.price} onChange={(event) => set(line.key, { price: event.target.value })} /></label>
      {total && allowed.includes('EXPENSE') && canDefer(line) && <label>Untuk berapa bulan<input type="number" min={2} max={120} placeholder="Kosongkan bila hanya bulan ini" value={line.months} onChange={(event) => set(line.key, { months: event.target.value })} /></label>}
      {total && allowed.includes('EXPENSE') && canCharge(line, book) && <label className="flex items-center md:col-span-2"><input type="checkbox" checked={line.toOwner} onChange={(event) => set(line.key, { toOwner: event.target.checked })} />Ditanggung pemilik unit (dipotong dari bagi hasilnya)</label>}
      {line.itemKind === 'EXPENSE' && allowed.includes('ASSET') && ['SUPPLIES', 'OTHER'].includes(line.expenseCategory) && Number(line.price) >= options.assets.capitalizeAbove && <p className="text-sm text-muted md:col-span-2">Kalau barangnya dipakai lebih dari setahun, pilih jenis Aset / furnitur supaya punya kartu dan disusutkan.</p>}
    </div>)}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" className="btn s" onClick={() => onChange([...lines, newLine({ itemKind: lines.at(-1)?.itemKind ?? kinds[0]! })])}><Plus size={15} aria-hidden />Tambah baris</button>
      <p>Total <b className="tabular-nums">{rp(lines.reduce((sum, line) => sum + lineTotal(line, total), 0))}</b></p>
    </div>
  </div>;
}

/** Pilihan buku, hanya pada pembukuan terpisah. */
export function BookSelect({ options, value, onChange }: { options: Options; value: string; onChange: (book: string) => void }) {
  if (options.books.length < 2) return null;
  return <label>Dicatat di buku<select value={value} onChange={(event) => onChange(event.target.value)}>
    {options.books.map((book) => <option key={book} value={book}>{book === 'ESTATE' ? options.estateName || 'Pengelola gedung' : 'Operator'}</option>)}
  </select></label>;
}

/** Tanggal, cara bayar, rekening, dan referensi. Rekening hanya tampil bila akuntansi aktif. */
export function PayFields({ options, defaultMethod = 'BANK_TRANSFER' }: { options: Pick<Options, 'cash' | 'today'>; defaultMethod?: string }) {
  const [method, setMethod] = useState(defaultMethod);
  const sources = options.cash.filter((row) => ['CASH', 'PETTY_CASH'].includes(row.kind) === (method === 'CASH'));
  return <>
    <label>Tanggal<input name="paymentDate" type="date" required max={options.today} defaultValue={options.today} /></label>
    <label>Cara bayar<select name="method" value={method} onChange={(event) => setMethod(event.target.value)}>
      {Object.entries(PAYMENT_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {sources.length > 0 && <label>Rekening<select key={method} name="cashAccountId" defaultValue=""><option value="">Rekening bawaan</option>{sources.map((row) => <option key={row.id} value={row.id}>{row.name}{row.restrictedFor ? ' (khusus dana cadangan)' : ''}</option>)}</select></label>}
    <label>No. referensi<input name="reference" maxLength={120} placeholder="No. transfer / bukti kas" /></label>
  </>;
}
export const payBody = (form: FormData) => ({ paymentDate: Text(form, 'paymentDate'), method: Text(form, 'method'), cashAccountId: Text(form, 'cashAccountId') || undefined, reference: Text(form, 'reference') || undefined });

/** Setujui langsung, atau tolak dengan alasan. */
export function Decide({ path, approve = 'Setujui', onDone, note }: { path: string; approve?: string; onDone?: () => void; note?: ReactNode }) {
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const save = useWrite((body: object) => post(path, body), () => { toast(rejecting ? 'Ditolak' : 'Disetujui'); onDone?.(); });
  return <section className="space-y-3 rounded-panel border border-line p-4">
    {note}
    {rejecting ? <Form onSubmit={(form) => save.mutate({ approve: false, note: Text(form, 'note') })} pending={save.isPending} error={save.error} action="Tolak">
      <label className="md:col-span-2">Alasan<input name="note" required minLength={3} maxLength={300} placeholder="Dibaca pengaju" /></label>
    </Form> : <>
      {Boolean(save.error) && <p role="alert" className="text-sm text-[var(--red)]">{(save.error as Error).message}</p>}
      <div className="flex flex-wrap gap-2"><button className="btn p" disabled={save.isPending} onClick={() => save.mutate({ approve: true })}>{approve}</button><button className="btn d" onClick={() => { save.reset(); setRejecting(true); }}>Tolak</button></div>
    </>}
  </section>;
}

/** Tanggal dari stempel waktu ISO, menurut jam perangkat. */
export const onDay = (stamp: string) => new Date(stamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export interface Ask { path: string; title: string; text: string; action: string; done: string }
/** Dialog alasan untuk batal, tutup, dan sejenisnya. */
export function ReasonDialog({ ask, onClose }: { ask?: Ask; onClose: () => void }) {
  const toast = useToast();
  const save = useWrite((form: FormData) => post(ask!.path, { reason: Text(form, 'reason') }), () => { toast(ask!.done); onClose(); });
  return <Modal open={!!ask} title={ask?.title} onClose={() => { if (!save.isPending) { save.reset(); onClose(); } }}>
    {ask && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={ask.action}>
      <p className="text-sm text-muted md:col-span-2">{ask.text}</p>
      <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label>
    </Form>}
  </Modal>;
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">{rows.filter(([, value]) => value !== null && value !== undefined && value !== '' && value !== false).map(([label, value]) =>
    <div key={label} className="flex justify-between gap-3 border-b border-line pb-1"><dt className="text-muted">{label}</dt><dd className="text-right">{value}</dd></div>)}</dl>;
}
