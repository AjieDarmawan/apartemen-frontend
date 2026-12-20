'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { api, patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { BookSelect, useOptions, type Options } from '@/features/purchasing/shared';
import { itemText, MOVEMENTS, PART_KINDS, REQUEST_COLORS, REQUEST_STATUS, type PartRequest } from './labels';

type Part = { id: string; propertyId: string; propertyName: string | null; sku: string; name: string; unit: string; stockQty: number; minStock: number; unitCost: number; stockValue: number; kind: string; book: string; low: boolean; isActive: boolean };
type Movement = { id: string; type: string; qty: number; value: number; reason: string | null; actorName: string | null; createdAt: string };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const TABS = [['', 'Permintaan teknisi'], ['stok', 'Stok'], ['amenities', 'Amenities per tipe unit']] as const;

/** Gudang: permintaan dari aplikasi Teknisi, stok bernilai per properti (?tab=stok), dan amenities tiap tipe unit. */
export function SparePartsPage() {
  const router = useRouter();
  const requested = useSearchParams().get('tab');
  const tab = requested === 'stok' || requested === 'amenities' ? requested : '';
  return <>
    <PageHeader title="Gudang" subtitle="Suku cadang, material, amenities, dan perlengkapan. Stok berkurang saat barang diserahkan atau dipakai." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan gudang">
      {TABS.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/spare-part?tab=${value}` : '/spare-part', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'stok' ? <StockTab /> : tab ? <AmenitiesTab /> : <RequestsTab />}
  </>;
}

function RequestsTab() {
  const [status, setStatus] = useState('PENDING,APPROVED,PARTIALLY_APPROVED');
  const list = useList<PartRequest>(`/spare-part-requests?${new URLSearchParams(status ? { status } : {})}`);
  const [openId, setOpenId] = useState<string>();
  const rows = list.result.data?.data ?? [];
  const open = rows.find((row) => row.id === openId);
  return <Card title="Permintaan teknisi">
    <div className="list-filters"><label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
      <option value="PENDING,APPROVED,PARTIALLY_APPROVED">Belum diserahkan</option>{Object.entries(REQUEST_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}<option value="">Semua</option>
    </select></label></div>
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={rows} empty="Tidak ada permintaan" columns={[
        { label: 'Permintaan', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{when(row.createdAt)}</p></> },
        { label: 'Teknisi', render: (row) => row.requestedByName ?? '—' },
        { label: 'Barang', render: (row) => <div className="max-w-sm">{row.items.map((item) => <p key={item.id}>{itemText(item)}</p>)}</div> },
        { label: 'Untuk tiket', render: (row) => row.ticket ? <div className="max-w-xs"><b>{row.ticket.code}</b><p className="text-xs text-muted">{row.ticket.description.slice(0, 80)}</p></div> : '—' },
        { label: 'Status', render: (row) => <Chip color={REQUEST_COLORS[row.status] ?? '--gry'}>{REQUEST_STATUS[row.status] ?? row.status}</Chip> },
        { label: 'Aksi', render: (row) => <button className={`btn s${['REJECTED', 'ISSUED'].includes(row.status) ? '' : ' p'}`} onClick={() => setOpenId(row.id)}>{row.status === 'PENDING' ? 'Periksa' : ['REJECTED', 'ISSUED'].includes(row.status) ? 'Lihat' : 'Serahkan'}</button> },
      ]} />{list.pages}
    </QueryState>
    {open && <RequestDialog key={open.id} row={open} onClose={() => setOpenId(undefined)} />}
  </Card>;
}

function RequestDialog({ row, onClose }: { row: PartRequest; onClose: () => void }) {
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const decide = useWrite((input: object) => post(`/spare-part-requests/${row.id}/decide`, input), () => { toast(rejecting ? 'Permintaan ditolak' : 'Permintaan disetujui'); onClose(); });
  const issue = useWrite(() => post(`/spare-part-requests/${row.id}/issue`), () => { toast('Barang diserahkan, stok berkurang'); onClose(); });
  return <Modal open side title={`Permintaan ${row.code}`} description={row.requestedByName ? `Dari ${row.requestedByName}, ${when(row.createdAt)}` : undefined} onClose={onClose}>
    <div className="space-y-4">
      <Chip color={REQUEST_COLORS[row.status] ?? '--gry'}>{REQUEST_STATUS[row.status] ?? row.status}</Chip>
      {row.ticket && <p>Tiket <b>{row.ticket.code}</b>: {row.ticket.description}</p>}
      {row.notes && <p>Catatan: {row.notes}</p>}
      {row.decisionNote && <p>Alasan: {row.decisionNote}</p>}
      {row.status === 'PENDING' && !rejecting ? <Form onSubmit={(form) => decide.mutate({ approve: true, items: row.items.map((item) => ({ id: item.id, qty: NumberField(form, item.id) })) })} pending={decide.isPending} error={decide.error} action="Setujui">
        {row.items.map((item) => <label key={item.id} className="md:col-span-2">{item.name} ({item.unit}) · diminta {item.requested}, stok {item.stock}
          <input name={item.id} type="number" required min={0} max={item.requested} step="0.01" defaultValue={Math.min(item.requested, Math.max(0, item.stock))} /></label>)}
      </Form> : !rejecting && <DataTable rows={row.items} columns={[
        { label: 'Barang', render: (item) => <b>{item.name}</b> }, { label: 'Diminta', render: (item) => `${item.requested} ${item.unit}` },
        { label: 'Disetujui', render: (item) => item.approved ?? '—' }, { label: 'Dipakai', render: (item) => item.used ?? '—' }, { label: 'Stok', render: (item) => item.stock },
      ]} />}
      {row.status === 'PENDING' && (rejecting
        ? <Form onSubmit={(form) => decide.mutate({ approve: false, note: Text(form, 'note') })} pending={decide.isPending} error={decide.error} action="Tolak permintaan">
          <label className="md:col-span-2">Alasan<input name="note" required minLength={3} maxLength={300} placeholder="Dibaca teknisi" /></label>
        </Form>
        : <button className="btn d" onClick={() => { decide.reset(); setRejecting(true); }}>Tolak</button>)}
      {['APPROVED', 'PARTIALLY_APPROVED'].includes(row.status) && <>
        {Boolean(issue.error) && <ErrorState error={issue.error} />}
        <button className="btn p" disabled={issue.isPending} onClick={() => issue.mutate(undefined)}>Barang sudah diserahkan</button>
      </>}
    </div>
  </Modal>;
}

function StockTab() {
  const { can } = useAuth();
  const options = useOptions();
  const [kind, setKind] = useState('');
  const [book, setBook] = useState('OPERATOR');
  const [q, setQ] = useState('');
  const [low, setLow] = useState(false);
  const list = useList<Part>(`/spare-parts?${new URLSearchParams({ ...(q ? { q } : {}), ...(low ? { low: '1' } : {}), ...(kind ? { kind } : {}) })}`);
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const create = useWrite((form: FormData) => post('/spare-parts', {
    propertyId: Text(form, 'propertyId'), sku: Text(form, 'sku'), name: Text(form, 'name'), unit: Text(form, 'unit'), stock: NumberField(form, 'stock'), minStock: NumberField(form, 'minStock'), unitCost: NumberField(form, 'unitCost'), kind: Text(form, 'kind'), book,
  }), () => { toast('Barang ditambahkan'); setCreating(false); });
  const rows = list.result.data?.data ?? [];
  const open = rows.find((row) => row.id === openId);
  return <Card title="Stok gudang" subtitle={`Nilai stok sesuai saringan: ${rp(Number(list.result.data?.meta?.value ?? 0))}`} actions={<div className="flex flex-wrap gap-2">{can('purchase.request') && <Link className="btn s" href="/pembelian?tab=permintaan&stok=menipis">Ajukan beli stok menipis</Link>}<button className="btn p" onClick={() => { create.reset(); setCreating(true); }}><Plus size={16} aria-hidden />Tambah barang</button></div>}>
    <div className="list-filters">
      <label>Cari<input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Nama atau kode" /></label>
      <label>Jenis<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="">Semua</option>{Object.entries(PART_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="!flex items-center gap-2 self-center"><input type="checkbox" className="!min-h-0 !w-auto" checked={low} onChange={(event) => setLow(event.target.checked)} />Stok menipis saja</label>
    </div>
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={rows} empty="Belum ada barang" columns={[
        { label: 'Barang', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{[row.sku, PART_KINDS[row.kind], row.propertyName].filter(Boolean).join(' · ')}</p></> },
        { label: 'Stok', render: (row) => <>{row.stockQty} {row.unit} {row.low && <Chip color="--red">Menipis</Chip>}</> },
        { label: 'Batas minimal', render: (row) => row.minStock },
        { label: 'Harga rata-rata', render: (row) => rp(row.unitCost) },
        { label: 'Nilai stok', render: (row) => <span className="tabular-nums">{rp(row.stockValue)}</span> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Ubah stok</button> },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={creating} title="Tambah barang" onClose={() => setCreating(false)}>
      <Form onSubmit={(form) => create.mutate(form)} pending={create.isPending} error={create.error ?? options.error} action="Simpan">
        <label className="md:col-span-2">Properti<select name="propertyId" required>{options.data?.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <label>Nama<input name="name" required minLength={2} maxLength={120} placeholder="MCB 16A" /></label>
        <label>Kode<input name="sku" required maxLength={40} placeholder="MCB-16" /></label>
        <label>Jenis<select name="kind" defaultValue="SPARE_PART">{Object.entries(PART_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {options.data && <BookSelect options={options.data} value={book} onChange={setBook} />}
        <label>Satuan<input name="unit" required maxLength={20} placeholder="buah, meter, liter" /></label>
        <label>Harga satuan (Rp)<input name="unitCost" type="number" required min={0} defaultValue={0} /></label>
        <label>Stok sekarang<input name="stock" type="number" required min={0} step="0.01" defaultValue={0} /></label>
        <label>Ingatkan kalau tinggal<input name="minStock" type="number" required min={0} step="0.01" defaultValue={0} /></label>
      </Form>
    </Modal>
    {open && <PartDialog key={open.id} part={open} options={options.data} onClose={() => setOpenId(undefined)} />}
  </Card>;
}

function PartDialog({ part, options, onClose }: { part: Part; options?: Options; onClose: () => void }) {
  const toast = useToast();
  const moves = useResource<Movement[]>(`/spare-parts/${part.id}/movements`);
  const [type, setType] = useState<'IN' | 'OUT' | 'ADJUSTMENT'>('IN');
  const [projectId, setProjectId] = useState('');
  const [unitId, setUnitId] = useState('');
  const projects = options?.projects.filter((row) => row.propertyId === part.propertyId && row.book === part.book) ?? [];
  const stock = useWrite((form: FormData) => post(`/spare-parts/${part.id}/stock`, type === 'IN' ? { type, qty: NumberField(form, 'qty'), unitCost: NumberField(form, 'unitCost'), reason: Text(form, 'reason') } : type === 'OUT' ? { type, qty: NumberField(form, 'qty'), unitId: !projectId && Text(form, 'unitId') || undefined, projectId: projectId || undefined, chargeToOwner: form.has('toOwner'), reason: Text(form, 'reason') } : { type, counted: NumberField(form, 'qty'), reason: Text(form, 'reason') }), () => toast('Stok diperbarui'));
  const edit = useWrite((form: FormData) => patch(`/spare-parts/${part.id}`, { minStock: NumberField(form, 'minStock'), unitCost: NumberField(form, 'unitCost') }), () => toast('Data barang disimpan'));
  const retire = useWrite(() => patch(`/spare-parts/${part.id}`, { isActive: false }), () => { toast('Barang tidak ditawarkan lagi'); onClose(); });
  return <Modal open wide title={part.name} description={`${part.sku} · ${part.propertyName} · stok ${part.stockQty} ${part.unit}`} onClose={onClose}>
    <div className="grid gap-6 md:grid-cols-2">
      <section className="space-y-5">
        <Form key={`${type}-${part.stockQty}`} onSubmit={(form) => stock.mutate(form)} pending={stock.isPending} error={stock.error} action="Simpan stok">
          <label className="md:col-span-2">Perubahan<select value={type} onChange={(event) => setType(event.target.value as typeof type)}><option value="IN">Barang masuk tanpa PO</option><option value="OUT">Dipakai di unit / area / proyek</option><option value="ADJUSTMENT">Koreksi hitung fisik</option></select></label>
          <label>{type === 'IN' ? 'Jumlah masuk' : type === 'OUT' ? 'Jumlah dipakai' : 'Jumlah hasil hitung'}<input name="qty" type="number" required min={type === 'ADJUSTMENT' ? 0 : 0.01} max={type === 'OUT' ? part.stockQty : undefined} step="0.01" /></label>
          {type === 'IN' && <label>Harga satuan (Rp)<input name="unitCost" type="number" required min={0} defaultValue={part.unitCost} /></label>}
          {type === 'OUT' && projects.length > 0 && <label>Untuk proyek<select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">Bukan untuk proyek</option>{projects.map((row) => <option key={row.id} value={row.id}>{row.number} · {row.name}</option>)}</select></label>}
          {type === 'OUT' && !projectId && <label>Untuk unit<select name="unitId" value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="">Area umum</option>{options?.units.filter((unit) => unit.propertyId === part.propertyId).map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>}
          {type === 'OUT' && !projectId && unitId && part.book === 'OPERATOR' && <label className="flex items-center md:col-span-2"><input name="toOwner" type="checkbox" />Ditanggung pemilik unit (dipotong dari bagi hasilnya)</label>}
          <label>Keterangan<input name="reason" required={type !== 'IN'} minLength={type === 'IN' ? undefined : 3} maxLength={200} placeholder={type === 'IN' ? 'Nomor nota' : type === 'OUT' ? 'Mis. ganti lampu koridor' : 'Alasan selisih'} /></label>
        </Form>
        <Form onSubmit={(form) => edit.mutate(form)} pending={edit.isPending} error={edit.error ?? retire.error} action="Simpan data">
          <label>Ingatkan kalau tinggal<input name="minStock" type="number" required min={0} step="0.01" defaultValue={part.minStock} /></label>
          <label>Harga satuan (Rp)<input name="unitCost" type="number" required min={0} defaultValue={part.unitCost} /></label>
        </Form>
        <button className="btn s d" disabled={retire.isPending} onClick={() => { if (confirm('Berhenti memakai barang ini? Teknisi tidak bisa memintanya lagi, riwayatnya tetap ada.')) retire.mutate(undefined); }}>Berhenti dipakai</button>
      </section>
      <section>
        <h3 className="mb-2">Riwayat stok</h3>
        <QueryState pending={moves.isPending} error={moves.error}>
          <DataTable rows={moves.data ?? []} empty="Belum ada perubahan stok" columns={[
            { label: 'Waktu', render: (row) => when(row.createdAt) },
            { label: 'Perubahan', render: (row) => <>{MOVEMENTS[row.type] ?? row.type}<p className="text-xs text-muted">{[row.reason, row.actorName].filter(Boolean).join(' · ')}</p></> },
            { label: 'Jumlah', render: (row) => <><b>{row.qty > 0 ? `+${row.qty}` : row.qty || '–'}</b>{row.value !== 0 && <p className="text-xs text-muted">{rp(row.value)}</p>}</> },
          ]} />
        </QueryState>
      </section>
    </div>
  </Modal>;
}

/** Barang yang otomatis keluar dari gudang tiap kamar selesai dibersihkan setelah check-out. */
function AmenitiesTab() {
  const options = useOptions();
  const [picked, setPicked] = useState('');
  const typeId = picked || options.data?.unitTypes[0]?.id || '';
  const template = useResource<{ sparePartId: string; qty: number }[]>(`/amenity-templates/${typeId}`, !!typeId);
  const type = options.data?.unitTypes.find((row) => row.id === typeId);
  return <Card title="Amenities per tipe unit" subtitle="Keluar dari stok otomatis saat pembersihan setelah check-out selesai.">
    <QueryState pending={options.isPending} error={options.error}>{options.data && (type ? <div className="space-y-4">
      <label className="block max-w-sm">Tipe unit<select value={typeId} onChange={(event) => setPicked(event.target.value)}>{options.data.unitTypes.map((row) => <option key={row.id} value={row.id}>{row.name} · {options.data!.properties.find((property) => property.id === row.propertyId)?.name}</option>)}</select></label>
      <QueryState pending={template.isPending} error={template.error}>{template.data && <AmenitiesForm key={typeId + JSON.stringify(template.data)} typeId={typeId} rows={template.data} options={options.data} propertyId={type.propertyId} />}</QueryState>
    </div> : <p className="note">Belum ada tipe unit.</p>)}</QueryState>
  </Card>;
}

function AmenitiesForm({ typeId, rows, options, propertyId }: { typeId: string; rows: { sparePartId: string; qty: number }[]; options: Options; propertyId: string }) {
  const toast = useToast();
  const parts = options.parts.filter((part) => part.propertyId === propertyId && ['AMENITY', 'LINEN'].includes(part.kind));
  const save = useWrite((form: FormData) => api(`/amenity-templates/${typeId}`, { method: 'PUT', body: JSON.stringify({ items: parts.map((part) => ({ sparePartId: part.id, qty: NumberField(form, part.id) })).filter((item) => item.qty > 0) }) }), () => toast('Amenities disimpan'));
  if (!parts.length) return <p className="note">Belum ada barang berjenis Amenities atau Linen di properti ini. Tambahkan dulu di tab Stok.</p>;
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
    {parts.map((part) => <label key={part.id}>{part.name} ({part.unit} per kamar)<input name={part.id} type="number" min={0} step="0.01" defaultValue={rows.find((row) => row.sparePartId === part.id)?.qty ?? 0} /></label>)}
  </Form>;
}
