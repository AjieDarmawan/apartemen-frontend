'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rp } from '@/lib/format';
import { AdvancePaymentForm } from './BillsTab';
import { useOptions, VENDOR_CATEGORIES } from './shared';

export type Vendor = {
  id: string; code: string; name: string; category: string; phone: string | null; email: string | null; address: string | null; npwp: string | null; isPkp: boolean; bankName: string | null; bankAccountNo: string | null; bankAccountHolder: string | null;
  paymentTermsDays: number; notes: string | null; isActive: boolean; payable: number; retention: number; advance: number;
};

/** Data vendor beserta utang, retensi, dan uang muka yang masih berjalan. */
export function VendorsTab() {
  const { can } = useAuth();
  const toast = useToast();
  const filters = useFilters({}, 'category');
  const [all, setAll] = useState(false);
  const list = useList<Vendor>(`/vendors?${filters.params}${all ? '&all=1' : ''}`);
  const options = useOptions(can('bill.pay'));
  const [editing, setEditing] = useState<Vendor | 'new'>();
  const [advance, setAdvance] = useState<Vendor>();
  const row = editing === 'new' ? undefined : editing;
  const save = useWrite((form: FormData) => {
    const body = { ...Object.fromEntries(['name', 'category', 'phone', 'email', 'address', 'npwp', 'bankName', 'bankAccountNo', 'bankAccountHolder', 'notes'].map((key) => [key, Text(form, key)])), isPkp: form.has('isPkp'), paymentTermsDays: NumberField(form, 'paymentTermsDays') };
    return row ? patch(`/vendors/${row.id}`, { ...body, isActive: form.has('isActive') }) : post('/vendors', body);
  }, () => { toast('Vendor disimpan'); setEditing(undefined); });
  return <Card title="Vendor" subtitle="Pemasok barang, kontraktor, dan penyedia jasa." actions={can('vendor.manage') && <button className="btn p" onClick={() => { save.reset(); setEditing('new'); }}><Plus size={17} aria-hidden />Tambah vendor</button>}>
    <ListFilters filters={filters} search="Nama, kode, atau telepon" kind={{ label: 'Kategori', options: VENDOR_CATEGORIES }} period={false} />
    <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={(event) => setAll(event.target.checked)} />Tampilkan yang nonaktif</label>
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada vendor" columns={[
        { label: 'Vendor', render: (item) => <><b>{item.name}</b>{!item.isActive && <> <Chip color="--gry">Nonaktif</Chip></>}<p className="text-xs text-muted">{[item.code, VENDOR_CATEGORIES[item.category], item.isPkp && 'PKP'].filter(Boolean).join(' · ')}</p></> },
        { label: 'Kontak', render: (item) => <span className="text-sm">{[item.phone, item.email].filter(Boolean).join(' · ') || '–'}</span> },
        { label: 'Rekening', render: (item) => <span className="text-sm">{[item.bankName, item.bankAccountNo, item.bankAccountHolder && `a.n. ${item.bankAccountHolder}`].filter(Boolean).join(' · ') || '–'}</span> },
        { label: 'Utang', render: (item) => <><b className="tabular-nums">{rp(item.payable)}</b><p className="text-xs text-muted">{[item.retention > 0 && `retensi ${rp(item.retention)}`, item.advance > 0 && `uang muka ${rp(item.advance)}`].filter(Boolean).join(' · ')}</p></> },
        { label: 'Aksi', render: (item) => <div className="flex flex-wrap gap-2">
          {can('vendor.manage') && <button className="btn s" onClick={() => { save.reset(); setEditing(item); }}>Ubah</button>}
          {can('bill.pay') && item.isActive && <button className="btn s" onClick={() => setAdvance(item)}>Bayar uang muka</button>}
        </div> },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={!!editing} title={row ? `Ubah ${row.name}` : 'Tambah vendor'} onClose={() => setEditing(undefined)}>
      {editing && <Form key={row?.id ?? 'new'} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan vendor">
        <label>Nama<input name="name" required minLength={2} maxLength={120} defaultValue={row?.name} /></label>
        <label>Kategori<select name="category" defaultValue={row?.category ?? 'MATERIAL'}>{Object.entries(VENDOR_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Telepon / WA<input name="phone" maxLength={30} defaultValue={row?.phone ?? ''} /></label>
        <label>Email<input name="email" type="email" maxLength={120} defaultValue={row?.email ?? ''} /></label>
        <label className="md:col-span-2">Alamat<input name="address" maxLength={300} defaultValue={row?.address ?? ''} /></label>
        <label>Bank<input name="bankName" maxLength={80} defaultValue={row?.bankName ?? ''} /></label>
        <label>No. rekening<input name="bankAccountNo" maxLength={50} inputMode="numeric" defaultValue={row?.bankAccountNo ?? ''} /></label>
        <label>Atas nama<input name="bankAccountHolder" maxLength={120} defaultValue={row?.bankAccountHolder ?? ''} /></label>
        <label>Tempo bayar (hari)<input name="paymentTermsDays" type="number" required min={0} max={365} defaultValue={row?.paymentTermsDays ?? 14} /></label>
        <label>NPWP<input name="npwp" maxLength={30} defaultValue={row?.npwp ?? ''} /></label>
        <label className="flex items-center gap-2"><input name="isPkp" type="checkbox" defaultChecked={row?.isPkp} />PKP (memungut PPN)</label>
        <label className="md:col-span-2">Catatan<input name="notes" maxLength={500} defaultValue={row?.notes ?? ''} /></label>
        {row && <label className="flex items-center gap-2"><input name="isActive" type="checkbox" defaultChecked={row.isActive} />Aktif, bisa dipilih di PO</label>}
      </Form>}
    </Modal>
    <Modal side open={!!advance} title={advance && `Uang muka ke ${advance.name}`} onClose={() => setAdvance(undefined)}>
      {advance && <QueryState pending={options.isPending} error={options.error}>{options.data && <AdvancePaymentForm options={options.data} vendor={advance} onDone={() => setAdvance(undefined)} />}</QueryState>}
    </Modal>
  </Card>;
}
