'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Attachments } from '@/components/Attachments';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { FINANCE_COLORS } from '@/features/finance/labels';
import { AppAccess } from '@/features/residents/AppAccess';
import { BILL_STATUS, monthLabel } from './labels';

type Owner = {
  id: string; name: string; phone: string; email: string | null; address: string | null; taxNumber: string | null; bankAccount: string | null; notes: string | null;
  isActive: boolean; isCompany: boolean; units: string[]; outstanding: number;
};
type OwnerDetail = Owner & {
  ownerships: { id: string; unitId: string; unitNumber: string; startDate: string; endDate: string | null; notes: string | null }[];
  invoices: { id: string; number: string; unitNumber: string | null; period: string | null; dueDate: string; total: number; paidAmount: number; creditedAmount: number; status: string }[];
};
type UnitOwnership = { id: string; number: string; propertyId: string; unitType: string; areaM2: number; owner: { id: string; name: string; phone: string; since: string; ownershipId: string } | null };
type Property = { id: string; name: string };

/** Menu Pemilik unit: tab Pemilik dan Unit (?tab=unit). */
export function OwnersPage() {
  const router = useRouter();
  const units = useSearchParams().get('tab') === 'unit';
  return <>
    <PageHeader title={pageTitle('/pemilik', units ? 'unit' : '')} subtitle="Data pemilik dan riwayat kepemilikan unit. Pemilik menerima tagihan iuran gedung (IPL, service charge, utilitas)." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan pemilik">
      {[['', 'Pemilik'], ['unit', 'Kepemilikan per unit']].map(([value, label]) => <button key={value} type="button" role="tab"
        aria-selected={units === (value === 'unit')} className={units === (value === 'unit') ? 'on' : ''}
        onClick={() => router.replace(value ? `/pemilik?tab=${value}` : '/pemilik', { scroll: false })}>{label}</button>)}
    </div>
    {units ? <UnitsTab /> : <OwnersTab />}
  </>;
}

function OwnerFields({ owner }: { owner?: Owner }) {
  return <>
    <label>Nama pemilik<input name="name" required minLength={2} maxLength={120} defaultValue={owner?.name} /></label>
    <label>Telepon / WA<input name="phone" required minLength={6} maxLength={30} defaultValue={owner?.phone} /></label>
    <label>Email<input name="email" type="email" maxLength={120} defaultValue={owner?.email ?? ''} /></label>
    <label>NPWP<input name="taxNumber" maxLength={40} defaultValue={owner?.taxNumber ?? ''} /></label>
    <label className="md:col-span-2">Alamat surat-menyurat<input name="address" maxLength={300} defaultValue={owner?.address ?? ''} /></label>
    <label>Rekening bank<input name="bankAccount" maxLength={120} placeholder="BCA 123456789 a.n. …" defaultValue={owner?.bankAccount ?? ''} /></label>
    <label>Catatan<input name="notes" maxLength={500} defaultValue={owner?.notes ?? ''} /></label>
    <label className="flex items-center md:col-span-2"><input name="isCompany" type="checkbox" defaultChecked={owner?.isCompany} />Ini perusahaan sendiri: iurannya jadi beban operator, tanpa bagi hasil</label>
  </>;
}
const ownerInput = (form: FormData) => ({ isCompany: form.has('isCompany'), ...Object.fromEntries(['name', 'phone', 'email', 'taxNumber', 'address', 'bankAccount', 'notes'].map((field) => [field, Text(form, field)])) });

function OwnersTab() {
  const { can } = useAuth();
  const toast = useToast();
  const manage = can('owner.manage');
  const filters = useFilters({ status: '1' }, 'type');
  const params = new URLSearchParams(filters.params);
  params.delete('status');
  if (filters.values.status) params.set('active', filters.values.status);
  const list = useList<Owner>(`/unit-owners?${params}`);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string>();
  const save = useWrite((form: FormData) => post<Owner>('/unit-owners', ownerInput(form)), ({ data }) => { toast(`Pemilik ${data.name} disimpan`); setCreating(false); });

  return <div className="space-y-4">
    <Modal side open={creating} title="Tambah pemilik" onClose={() => { if (!save.isPending) setCreating(false); }}>
      <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan pemilik"><OwnerFields /></Form>
    </Modal>
    <Card title="Daftar pemilik" actions={manage && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tambah pemilik</button>}>
      <ListFilters filters={filters} search="Nama, telepon, atau email" status={{ 1: 'Aktif', 0: 'Nonaktif' }} statusAll="Semua" period={false} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada pemilik" columns={[
          { label: 'Pemilik', render: (row) => <><b>{row.name}</b>{!row.isActive && <> <Chip color="--gry">Nonaktif</Chip></>}{row.isCompany && <> <Chip color="--blu">Perusahaan sendiri</Chip></>}<p className="text-xs text-muted">{[row.phone, row.email].filter(Boolean).join(' · ')}</p></> },
          { label: 'Unit dimiliki', render: (row) => row.units.length ? row.units.join(', ') : <span className="text-muted">—</span> },
          { label: 'Iuran belum dibayar', render: (row) => row.outstanding ? <b className="text-danger">{rp(row.outstanding)}</b> : <span className="text-muted">Tidak ada</span> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row.id)}>Detail</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    {open && <OwnerDialog id={open} onClose={() => setOpen(undefined)} />}
  </div>;
}

function OwnerDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const manage = can('owner.manage');
  const owner = useResource<OwnerDetail>(`/unit-owners/${id}`);
  const [editing, setEditing] = useState(false);
  const save = useWrite((form: FormData) => patch(`/unit-owners/${id}`, ownerInput(form)), () => { toast('Data pemilik disimpan'); setEditing(false); });
  const toggle = useWrite((isActive: boolean) => patch(`/unit-owners/${id}`, { isActive }), () => toast('Status pemilik diubah'));
  const data = owner.data;
  return <Modal open wide title={data?.name ?? 'Pemilik'} onClose={onClose}>
    <QueryState pending={owner.isPending} error={owner.error}>
      {data && <div className="space-y-5">
        {editing
          ? <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan perubahan"><OwnerFields owner={data} /></Form>
          : <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Telepon</dt><dd className="m-0"><PhoneLink phone={data.phone} /></dd>
            <dt className="text-muted">Email</dt><dd className="m-0">{data.email ?? '—'}</dd>
            <dt className="text-muted">Alamat</dt><dd className="m-0">{data.address ?? '—'}</dd>
            <dt className="text-muted">NPWP</dt><dd className="m-0">{data.taxNumber ?? '—'}</dd>
            <dt className="text-muted">Rekening</dt><dd className="m-0">{data.bankAccount ?? '—'}</dd>
            <dt className="text-muted">Catatan</dt><dd className="m-0">{data.notes ?? '—'}</dd>
            <dt className="text-muted">Iuran belum dibayar</dt><dd className="m-0 font-bold">{rp(data.outstanding)}</dd>
          </dl>}
        {manage && !editing && <div className="flex flex-wrap gap-2">
          <button className="btn s" onClick={() => { save.reset(); setEditing(true); }}>Ubah data</button>
          <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(!data.isActive)}>{data.isActive ? 'Nonaktifkan' : 'Aktifkan lagi'}</button>
        </div>}
        {toggle.error && <p className="text-sm text-danger" role="alert">{(toggle.error as Error).message}</p>}
        {can('resident.manage') && data.isActive && <AppAccess person={{ ownerId: data.id }} name={data.name} email={data.email} phone={data.phone} />}
        <section>
          <h3 className="mb-2 font-bold">Riwayat kepemilikan</h3>
          <DataTable rows={data.ownerships} empty="Belum memiliki unit" columns={[
            { label: 'Unit', render: (row) => <b>{row.unitNumber}</b> },
            { label: 'Periode', render: (row) => `${fd(row.startDate, true)} – ${row.endDate ? fd(row.endDate, true) : 'sekarang'}` },
            { label: 'Catatan', render: (row) => row.notes ?? '' },
          ]} />
        </section>
        <section>
          <h3 className="mb-2 font-bold">Tagihan iuran terakhir</h3>
          <DataTable rows={data.invoices} empty="Belum ada tagihan" columns={[
            { label: 'Nomor', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">Unit {row.unitNumber}{row.period && ` · ${monthLabel(row.period)}`}</p></> },
            { label: 'Jatuh tempo', render: (row) => fd(row.dueDate, true) },
            { label: 'Tagihan', render: (row) => <>{rp(row.total)}{row.paidAmount > 0 && row.paidAmount < row.total && <p className="text-xs text-muted">dibayar {rp(row.paidAmount)}</p>}{row.creditedAmount > 0 && <p className="text-xs text-muted">dikurangi {rp(row.creditedAmount)}</p>}</> },
            { label: 'Status', render: (row) => <Chip color={FINANCE_COLORS[row.status] ?? '--gry'}>{BILL_STATUS[row.status] ?? row.status}</Chip> },
          ]} />
        </section>
        <Attachments ownerType="UNIT_OWNER" ownerId={id} />
      </div>}
    </QueryState>
  </Modal>;
}

function UnitsTab() {
  const { can, user } = useAuth();
  const toast = useToast();
  const manage = can('owner.manage');
  const properties = useResource<Property[]>('/properties', can('unit.view'));
  const [propertyId, setPropertyId] = useState('');
  const [q, setQ] = useState('');
  const property = propertyId || properties.data?.[0]?.id || '';
  const units = useResource<UnitOwnership[]>(`/unit-ownerships?propertyId=${property}${q ? `&q=${encodeURIComponent(q)}` : ''}`, !!property);
  const owners = useResource<Owner[]>('/unit-owners?active=1&pageSize=100', manage);
  const [task, setTask] = useState<{ unit: UnitOwnership; action: 'set' | 'end' }>();
  const today = todayIn(user?.company?.timezone);
  const write = useWrite((form: FormData) => task!.action === 'set'
    ? post('/unit-ownerships', { unitId: task!.unit.id, ownerId: Text(form, 'ownerId'), startDate: Text(form, 'startDate'), notes: Text(form, 'notes') || undefined })
    : post(`/unit-ownerships/${task!.unit.owner!.ownershipId}/end`, { endDate: Text(form, 'endDate') }),
  () => { toast(task?.action === 'set' ? `Pemilik unit ${task.unit.number} dicatat` : `Kepemilikan unit ${task?.unit.number} diakhiri`); setTask(undefined); });
  const rows = units.data ?? [];
  const owned = rows.filter((row) => row.owner).length;

  return <Card title="Kepemilikan per unit" subtitle={rows.length ? `${owned} dari ${rows.length} unit punya pemilik tercatat. Unit tanpa pemilik dianggap milik pengelola dan tidak ditagih iuran.` : undefined}>
    <div className="list-filters">
      <label>Properti<select value={property} onChange={(event) => setPropertyId(event.target.value)}>
        {properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <label className="grow">Cari unit<input type="search" value={q} maxLength={50} placeholder="Nomor unit" onChange={(event) => setQ(event.target.value)} /></label>
    </div>
    <QueryState pending={properties.isPending || (!!property && units.isPending)} error={properties.error ?? units.error}>
      <DataTable rows={rows} empty="Tidak ada unit" columns={[
        { label: 'Unit', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{row.unitType} · {row.areaM2} m²</p></> },
        { label: 'Pemilik', render: (row) => row.owner ? <>{row.owner.name}<p className="text-xs text-muted">{row.owner.phone} · sejak {fd(row.owner.since, true)}</p></> : <span className="text-muted">Dikelola perusahaan</span> },
        { label: 'Aksi', render: (row) => manage && <div className="flex flex-wrap gap-2">
          <button className="btn s" onClick={() => { write.reset(); setTask({ unit: row, action: 'set' }); }}>{row.owner ? 'Ganti pemilik' : 'Catat pemilik'}</button>
          {row.owner && <button className="btn s" onClick={() => { write.reset(); setTask({ unit: row, action: 'end' }); }}>Akhiri</button>}
        </div> },
      ]} />
    </QueryState>
    <Modal open={!!task} title={task && (task.action === 'set' ? `Pemilik unit ${task.unit.number}` : `Akhiri kepemilikan ${task.unit.number}`)} onClose={() => { if (!write.isPending) setTask(undefined); }}>
      {task && <Form onSubmit={(form) => write.mutate(form)} pending={write.isPending} error={write.error ?? owners.error} action={task.action === 'set' ? 'Simpan pemilik' : 'Akhiri kepemilikan'}>
        {task.action === 'set' ? <>
          {task.unit.owner && <p className="text-sm text-muted md:col-span-2">Kepemilikan {task.unit.owner.name} otomatis berakhir sehari sebelum tanggal mulai pemilik baru.</p>}
          <label>Pemilik<select name="ownerId" required defaultValue="">
            <option value="" disabled>Pilih pemilik</option>
            {owners.data?.filter((row) => row.id !== task.unit.owner?.id).map((row) => <option key={row.id} value={row.id}>{row.name} · {row.phone}</option>)}
          </select></label>
          <label>Mulai berlaku<input name="startDate" type="date" required defaultValue={today} /></label>
          <label className="md:col-span-2">Catatan<input name="notes" maxLength={300} placeholder="Mis. AJB no. …, jual beli dari pemilik lama" /></label>
          {!owners.data?.length && <p className="text-sm text-muted md:col-span-2">Belum ada pemilik aktif. Tambahkan dulu di tab Pemilik.</p>}
        </> : <>
          <p className="text-sm text-muted md:col-span-2">Unit {task.unit.number} kembali dikelola perusahaan dan tidak lagi ditagih iuran mulai bulan berikutnya.</p>
          <label>Tanggal berakhir<input name="endDate" type="date" required defaultValue={today} min={task.unit.owner?.since} /></label>
        </>}
      </Form>}
    </Modal>
  </Card>;
}
