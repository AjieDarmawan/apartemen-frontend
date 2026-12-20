'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Attachments, uploadAttachment } from '@/components/Attachments';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { ASSET_CATEGORIES } from '@/features/assets/labels';
import { FUNDS, useOptions } from '@/features/purchasing/shared';
import { EXPENSE_CATEGORIES, EXPENSE_STATUS } from './labels';

type Expense = {
  id: string; number: string; propertyName: string | null; category: string; description: string; vendor: string | null; amount: number; expenseDate: string;
  method: string; cashAccountName: string | null; reference: string | null; status: string; voidReason: string | null; createdByName: string | null; voidedByName: string | null;
  projectNumber: string | null; assetCategory: string | null; fundedBy: string; prepaidMonths: number | null; chargeToOwner: boolean;
};

/** Catat uang keluar operasional gedung; masuk ke laporan pengeluaran dan arus kas. */
export function ExpensesPage() {
  const { user, can } = useAuth();
  const toast = useToast();
  const today = todayIn(user?.company?.timezone);
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const filters = useFilters({ status: 'POSTED', from: `${today.slice(0, 7)}-01`, to: today }, 'category');
  const list = useList<Expense>(`/expenses?${filters.params}`);
  const [creating, setCreating] = useState(false);
  const [method, setMethod] = useState('BANK_TRANSFER');
  // Kosong bila akuntansi belum aktif: pilihan rekening tidak ditampilkan.
  const vendors = useResource<{ id: string; name: string }[]>('/vendors/options', creating);
  const options = useOptions(creating);
  const [book, setBook] = useState('');
  // Dicatat sebagai biaya, aset (dibuatkan kartu), atau belanja proyek.
  const [target, setTarget] = useState<'EXPENSE' | 'ASSET' | 'PROJECT'>('EXPENSE');
  const [propertyId, setPropertyId] = useState('');
  const [fundedBy, setFundedBy] = useState('OPERATING');
  const [unitId, setUnitId] = useState('');
  const [toOwner, setToOwner] = useState(false);
  const units = options.data?.units.filter((row) => row.propertyId === propertyId) ?? [];
  const chargeable = target === 'EXPENSE' && !!unitId && fundedBy === 'OPERATING' && book !== 'ESTATE';
  const charged = chargeable && toOwner;
  const cash = useResource<{ id: string; name: string; kind: string; restrictedFor: string | null }[]>('/accounting/cash-accounts/options', creating);
  const active = (cash.data?.length ?? 0) > 0;
  const sources = (cash.data ?? []).filter((row) => ['CASH', 'PETTY_CASH'].includes(row.kind) === (method === 'CASH'));
  const [open, setOpen] = useState<Expense>();
  const [voiding, setVoiding] = useState<Expense>();
  const save = useWrite(async (form: FormData) => {
    const { data } = await post<Expense>('/expenses', {
      propertyId: target === 'PROJECT' ? undefined : propertyId || undefined, category: target === 'EXPENSE' ? Text(form, 'category') : 'OTHER',
      projectId: target === 'PROJECT' ? Text(form, 'projectId') : undefined, assetCategory: target === 'ASSET' ? Text(form, 'assetCategory') : undefined, unitId: target !== 'PROJECT' && unitId || undefined, chargeToOwner: charged, fundedBy: target === 'PROJECT' ? undefined : fundedBy,
      description: Text(form, 'description'), vendor: Text(form, 'vendor') || undefined, vendorId: vendors.data?.find((row) => row.name.toLowerCase() === Text(form, 'vendor').toLowerCase())?.id, book: target === 'PROJECT' ? undefined : fundedBy === 'SINKING_FUND' ? 'ESTATE' : book || undefined,
      amount: NumberField(form, 'amount'), expenseDate: Text(form, 'expenseDate'), method, cashAccountId: Text(form, 'cashAccountId') || undefined, reference: Text(form, 'reference') || undefined, prepaidMonths: Number(Text(form, 'prepaidMonths')) || undefined,
    });
    const file = form.get('receipt');
    if (!(file instanceof File) || !file.size) return { data };
    // Pengeluaran sudah tersimpan; nota yang gagal diunggah bisa ditambahkan dari detail.
    try { await uploadAttachment({ ownerType: 'EXPENSE', ownerId: data.id }, 'RECEIPT', file); return { data }; } catch (error) { return { data, uploadError: (error as Error).message }; }
  }, ({ data, uploadError }: { data: Expense; uploadError?: string }) => {
    toast(uploadError ? `Pengeluaran ${data.number} dicatat, tetapi nota gagal diunggah (${uploadError})` : `Pengeluaran ${data.number} dicatat`, !!uploadError);
    setCreating(false); setUnitId(''); setToOwner(false);
  });
  const cancel = useWrite((form: FormData) => post(`/expenses/${voiding!.id}/void`, { reason: Text(form, 'reason') }), () => { toast('Pengeluaran dibatalkan'); setVoiding(undefined); });

  return <>
    <PageHeader title="Pengeluaran gedung" subtitle="Biaya operasional gedung: listrik PLN, gaji, kebersihan, keamanan, perbaikan, dan lainnya."
      actions={<button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Catat pengeluaran</button>} />
    <div className="space-y-4">
      <Modal side open={creating} title="Catat pengeluaran" onClose={() => { if (!save.isPending) setCreating(false); }}>
        <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan pengeluaran">
          {options.data && <label className="md:col-span-2">Dicatat sebagai<select value={target} onChange={(event) => setTarget(event.target.value as typeof target)}>
            <option value="EXPENSE">Biaya operasional</option><option value="ASSET">Aset / furnitur (dibuatkan kartu dan disusutkan)</option>{options.data.projects.length > 0 && <option value="PROJECT">Belanja proyek</option>}
          </select></label>}
          {target === 'PROJECT' && <label className="md:col-span-2">Proyek<select name="projectId" required defaultValue=""><option value="" disabled>Pilih proyek</option>{options.data?.projects.map((row) => <option key={row.id} value={row.id}>{row.number} · {row.name}</option>)}</select></label>}
          {target === 'ASSET' && <label>Kategori aset<select name="assetCategory" required defaultValue=""><option value="" disabled>Pilih kategori</option>{Object.entries(ASSET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
          {target === 'EXPENSE' && <label>Kategori<select name="category" required defaultValue="">
            <option value="" disabled>Pilih kategori</option>
            {Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>}
          {target !== 'PROJECT' && <label>Properti<select required={target === 'ASSET'} value={propertyId} onChange={(event) => { setPropertyId(event.target.value); setUnitId(''); }}>
            <option value="" disabled={target === 'ASSET'}>{target === 'ASSET' ? 'Pilih properti' : 'Umum / semua properti'}</option>
            {properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>}
          {target !== 'PROJECT' && propertyId && units.length > 0 && <label>{target === 'ASSET' ? 'Ditaruh di unit' : 'Untuk unit'}<select value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="">{target === 'ASSET' ? 'Area umum / gudang' : 'Area umum / tidak khusus'}</option>{units.map((row) => <option key={row.id} value={row.id}>{row.number}</option>)}</select></label>}
          <label className="md:col-span-2">Keterangan<input name="description" required minLength={3} maxLength={300} placeholder={target === 'ASSET' ? 'Nama barangnya, mis. TV 43 inci' : 'Mis. tagihan PLN area bersama Desember'} /></label>
          <label>Jumlah (Rp)<input name="amount" type="number" required min={1} /></label>
          <label>Tanggal<input name="expenseDate" type="date" required max={today} defaultValue={today} /></label>
          <label>Dibayar dengan<select value={method} onChange={(event) => setMethod(event.target.value)}>
            {Object.entries(PAYMENT_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          {sources.length > 0 && <label>Dibayar dari<select key={method} name="cashAccountId" defaultValue="">
            <option value="">Rekening bawaan</option>
            {sources.map((row) => <option key={row.id} value={row.id}>{row.name}{row.restrictedFor ? ' (khusus dana cadangan)' : ''}</option>)}
          </select></label>}
          <label>Vendor / penerima<input name="vendor" list="daftar-vendor" maxLength={120} placeholder="PLN, CV Bersih Jaya, …" /><datalist id="daftar-vendor">{vendors.data?.map((row) => <option key={row.id} value={row.name} />)}</datalist></label>
          {target !== 'PROJECT' && <label>Dibiayai dari<select value={fundedBy} onChange={(event) => setFundedBy(event.target.value)}>{Object.entries(FUNDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
          {target !== 'PROJECT' && fundedBy === 'OPERATING' && (options.data?.books.length ?? 0) > 1 && <label>Dicatat di buku<select value={book} onChange={(event) => setBook(event.target.value)}><option value="">Otomatis menurut kategori</option><option value="OPERATOR">Operator</option><option value="ESTATE">{options.data?.estateName || 'Pengelola gedung'}</option></select></label>}
          {target === 'EXPENSE' && fundedBy === 'OPERATING' && active && !charged && <label>Untuk berapa bulan<input name="prepaidMonths" type="number" min={2} max={120} placeholder="Kosongkan bila hanya bulan ini" /></label>}
          {chargeable && <label className="flex items-center md:col-span-2"><input type="checkbox" checked={toOwner} onChange={(event) => setToOwner(event.target.checked)} />Ditanggung pemilik unit (dipotong dari bagi hasilnya)</label>}
          <label>No. referensi<input name="reference" maxLength={120} placeholder="No. transfer / nota" /></label>
          <label>Nota / kuitansi<input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
        </Form>
      </Modal>
      <Card title="Daftar pengeluaran" subtitle={`Total tercatat sesuai filter: ${rp(Number(list.result.data?.meta?.amount ?? 0))}`}>
        <ListFilters filters={filters} search="Nomor, keterangan, atau vendor" status={EXPENSE_STATUS} kind={{ label: 'Kategori', options: EXPENSE_CATEGORIES }} periodLabel="Tanggal" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
          <DataTable rows={list.result.data?.data ?? []} empty="Belum ada pengeluaran" columns={[
            { label: 'Tanggal', render: (row) => <>{fd(row.expenseDate, true)}<p className="text-xs text-muted">{row.number}</p></> },
            { label: 'Keterangan', render: (row) => <>{row.description}<p className="text-xs text-muted">{[row.projectNumber ? `Proyek ${row.projectNumber}` : row.assetCategory ? `Aset: ${ASSET_CATEGORIES[row.assetCategory]}` : EXPENSE_CATEGORIES[row.category], row.fundedBy === 'SINKING_FUND' && 'dana cadangan', row.prepaidMonths && `dibagi ${row.prepaidMonths} bulan`, row.chargeToOwner && 'ditanggung pemilik unit', row.vendor, row.propertyName].filter(Boolean).join(' · ')}</p></> },
            { label: 'Jumlah', render: (row) => <><b className={row.status === 'VOIDED' ? 'line-through' : ''}>{rp(row.amount)}</b><p className="text-xs text-muted">{row.cashAccountName ?? PAYMENT_METHODS[row.method]}{row.reference && ` · ${row.reference}`}</p></> },
            { label: 'Status', render: (row) => <><Chip color={row.status === 'POSTED' ? '--grn' : '--gry'}>{EXPENSE_STATUS[row.status]}</Chip>
              <p className="text-xs text-muted">{row.status === 'VOIDED' ? `${row.voidReason} · ${row.voidedByName ?? ''}` : row.createdByName}</p></> },
            { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
              <button className="btn s" onClick={() => setOpen(row)}>Nota</button>
              {row.status === 'POSTED' && <button className="btn s d" onClick={() => { cancel.reset(); setVoiding(row); }}>Batalkan</button>}
            </div> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    <Modal open={!!open} title={open && `Nota ${open.number}`} onClose={() => setOpen(undefined)}>
      {open && <Attachments ownerType="EXPENSE" ownerId={open.id} addOnly readOnly={open.status === 'VOIDED'} />}
    </Modal>
    <Modal open={!!voiding} title={voiding && `Batalkan ${voiding.number}`} onClose={() => { if (!cancel.isPending) setVoiding(undefined); }}>
      {voiding && <Form onSubmit={(form) => cancel.mutate(form)} pending={cancel.isPending} error={cancel.error} action="Batalkan pengeluaran">
        <p className="text-sm text-muted md:col-span-2">{voiding.description} · {rp(voiding.amount)}. Nomor tetap tercatat, tetapi tidak dihitung di laporan.</p>
        <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. dobel input, salah nominal" /></label>
      </Form>}
    </Modal>
  </>;
}
