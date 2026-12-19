'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { COLORS, Decide, onDay, ReasonDialog, REQUEST_STATUS, useOptions, type Ask, type Options } from './shared';

export type PurchaseRequest = {
  id: string; number: string; propertyId: string; propertyName: string | null; ticketCode: string | null; reason: string; neededDate: string | null; status: string; requestedBy: string; requestedByName: string | null; decidedByName: string | null;
  decisionNote: string | null; createdAt: string; estimate: number; orders: { id: string; number: string; status: string }[];
  items: { id: string; sparePartId: string | null; description: string; qty: number; unit: string | null; estUnitPrice: number }[];
};

/** Permintaan pembelian dari teknisi, housekeeping, atau gudang. `onOrder` membuka form PO berisi barangnya. */
export function RequestsTab({ onOrder, lowStock, onLowStockClose }: { onOrder: (row: PurchaseRequest) => void; lowStock: boolean; onLowStockClose: () => void }) {
  const { user, can } = useAuth();
  const filters = useFilters({ status: 'SUBMITTED,APPROVED' });
  const list = useList<PurchaseRequest>(`/purchase-requests?${filters.params}`);
  const options = useOptions(can('purchase.request'));
  const [creating, setCreating] = useState(lowStock);
  const [openId, setOpenId] = useState<string>();
  const [ask, setAsk] = useState<Ask>();
  const rows = list.result.data?.data ?? [];
  const open = rows.find((row) => row.id === openId);
  const close = () => { setCreating(false); if (lowStock) onLowStockClose(); };
  return <Card title="Permintaan pembelian" subtitle="Diajukan petugas, disetujui atasan, lalu dijadikan PO."
    actions={can('purchase.request') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Ajukan permintaan</button>}>
    <ListFilters filters={filters} search="Nomor, alasan, atau barang" status={[['SUBMITTED,APPROVED', 'Belum dipesan'], ...Object.entries(REQUEST_STATUS)]} periodLabel="Diajukan" />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={rows} empty="Tidak ada permintaan pembelian" columns={[
        { label: 'Permintaan', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{onDay(row.createdAt)} · {row.requestedByName}</p></> },
        { label: 'Barang', render: (row) => <div className="max-w-sm">{row.items.slice(0, 3).map((item) => <p key={item.id}>{item.description} · {item.qty} {item.unit}</p>)}{row.items.length > 3 && <p className="text-xs text-muted">+{row.items.length - 3} barang lain</p>}</div> },
        { label: 'Alasan', render: (row) => <>{row.reason}<p className="text-xs text-muted">{[row.ticketCode, row.neededDate && `dibutuhkan ${fd(row.neededDate)}`].filter(Boolean).join(' · ')}</p></> },
        { label: 'Perkiraan', render: (row) => (row.estimate ? rp(row.estimate) : '–') },
        { label: 'Status', render: (row) => <><Chip color={COLORS[row.status]!}>{REQUEST_STATUS[row.status]}</Chip><p className="text-xs text-muted">{row.decisionNote || row.orders.map((po) => po.number).join(', ')}</p></> },
        { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
          {row.status === 'APPROVED' && can('purchase.order') && <button className="btn s p" onClick={() => onOrder(row)}>Buat PO</button>}
          {row.status === 'SUBMITTED' && can('purchase.approve') && row.requestedBy !== user?.id && <button className="btn s p" onClick={() => setOpenId(row.id)}>Periksa</button>}
          {['SUBMITTED', 'APPROVED'].includes(row.status) && (row.requestedBy === user?.id || can('purchase.order')) && <button className="btn s d" onClick={() => setAsk({ path: `/purchase-requests/${row.id}/cancel`, title: `Batalkan ${row.number}`, text: row.reason, action: 'Batalkan permintaan', done: 'Permintaan dibatalkan' })}>Batalkan</button>}
        </div> },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={creating} title="Ajukan permintaan pembelian" onClose={close}>
      <QueryState pending={options.isPending} error={options.error}>{options.data && <RequestForm options={options.data} low={lowStock} onDone={close} />}</QueryState>
    </Modal>
    <Modal side open={!!open} title={open && `Periksa ${open.number}`} description={open && `${open.requestedByName} · ${open.propertyName}`} onClose={() => setOpenId(undefined)}>
      {open && <div className="space-y-4">
        <p>{open.reason}</p>
        <DataTable rows={open.items} columns={[{ label: 'Barang', render: (item) => item.description }, { label: 'Jumlah', render: (item) => `${item.qty} ${item.unit ?? ''}` }, { label: 'Perkiraan harga', render: (item) => (item.estUnitPrice ? rp(item.estUnitPrice) : '–') }]} />
        <Decide path={`/purchase-requests/${open.id}/decide`} onDone={() => setOpenId(undefined)} />
      </div>}
    </Modal>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </Card>;
}

type Item = { key: number; sparePartId: string; description: string; qty: string; unit: string; price: string };
let key = 0;

function RequestForm({ options, low, onDone }: { options: Options; low: boolean; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const [propertyId, setPropertyId] = useState(options.properties[0]?.id ?? '');
  const blank = (): Item => ({ key: ++key, sparePartId: '', description: '', qty: '1', unit: '', price: '' });
  /** Barang gudang yang menyentuh batas minimal, diisi sampai dua kali batasnya. */
  const lowItems = (property: string) => {
    const rows = options.parts.filter((part) => part.propertyId === property && part.minStock > 0 && part.stockQty <= part.minStock)
      .map((part) => ({ key: ++key, sparePartId: part.id, description: part.name, qty: String(Math.max(1, part.minStock * 2 - part.stockQty)), unit: part.unit, price: String(part.unitCost || '') }));
    return rows.length ? rows : [blank()];
  };
  const [items, setItems] = useState<Item[]>(() => (low ? lowItems(propertyId) : [blank()]));
  const set = (id: number, change: Partial<Item>) => setItems(items.map((item) => (item.key === id ? { ...item, ...change } : item)));
  const parts = options.parts.filter((part) => part.propertyId === propertyId);
  const save = useWrite((form: FormData) => post<{ number: string }>('/purchase-requests', {
    propertyId, reason: Text(form, 'reason'), neededDate: Text(form, 'neededDate') || undefined, clientRef: ref,
    items: items.map((item) => ({ sparePartId: item.sparePartId || undefined, description: item.description, qty: Number(item.qty), unit: item.unit || undefined, estUnitPrice: Number(item.price || 0) })),
  }), ({ data }) => { toast(`${data.number} diajukan`); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Ajukan">
    <label>Properti<select value={propertyId} onChange={(event) => { setPropertyId(event.target.value); setItems(low ? lowItems(event.target.value) : [blank()]); }}>{options.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <label>Dibutuhkan tanggal<input name="neededDate" type="date" min={options.today} /></label>
    <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} defaultValue={low ? 'Stok gudang menipis' : ''} placeholder="Mis. stok lampu habis untuk lantai 3" /></label>
    <div className="space-y-3 md:col-span-2">
      {items.map((item, index) => <div key={item.key} className="grid gap-3 rounded-panel border border-line p-3 md:grid-cols-2">
        <div className="flex items-center justify-between md:col-span-2"><b>Barang {index + 1}</b>{items.length > 1 && <button type="button" className="ib" aria-label={`Hapus barang ${index + 1}`} onClick={() => setItems(items.filter((row) => row.key !== item.key))}><Trash2 size={15} /></button>}</div>
        <label>Dari daftar gudang<select value={item.sparePartId} onChange={(event) => { const part = parts.find((row) => row.id === event.target.value); set(item.key, part ? { sparePartId: part.id, description: part.name, unit: part.unit, price: String(part.unitCost || '') } : { sparePartId: '' }); }}>
          <option value="">Barang baru / lainnya</option>{parts.map((part) => <option key={part.id} value={part.id}>{part.name} · stok {part.stockQty}</option>)}
        </select></label>
        <label>Nama barang<input required minLength={2} maxLength={200} value={item.description} readOnly={!!item.sparePartId} onChange={(event) => set(item.key, { description: event.target.value })} /></label>
        <label>Jumlah<input type="number" required min={0.01} step={0.01} value={item.qty} onChange={(event) => set(item.key, { qty: event.target.value })} /></label>
        <label>Satuan<input maxLength={20} value={item.unit} readOnly={!!item.sparePartId} placeholder="buah, meter, liter" onChange={(event) => set(item.key, { unit: event.target.value })} /></label>
        <label>Perkiraan harga satuan (Rp)<input type="number" min={0} value={item.price} onChange={(event) => set(item.key, { price: event.target.value })} /></label>
      </div>)}
      <button type="button" className="btn s" onClick={() => setItems([...items, blank()])}><Plus size={15} aria-hidden />Tambah barang</button>
    </div>
  </Form>;
}
