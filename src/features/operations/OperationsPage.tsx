'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, Chip, ErrorState, Modal, PageHeader } from '@/components/ui';
import { ChevronRight, Plus } from 'lucide-react';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ChangePassword } from '@/features/settings/ChangePassword';
import { SlaSettings } from '@/features/frontoffice/SlaSettings';
import { HousekeepingSettings } from '@/features/housekeeping/HousekeepingSettings';
import { BuildingSettings } from '@/features/building/BuildingSettings';
import { AppearanceSettings } from '@/features/settings/AppearanceSettings';
import { canOpen } from '@/features/guide/GuidePanel';
import { notificationHref } from './notificationLink';
import { fd } from '@/lib/format';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import type { Unit } from '@/features/bookings/types';
import { VisitorPassButton, type PassVisitor } from '@/features/security/VisitorPass';
import { ID_TYPES } from '@/features/security/labels';

type Visitor = PassVisitor & { idType: string | null; idNumberLast4: string | null; phone: string | null };
type Notification = { id: string; key: string; message: string; readAt?: string; createdAt: string };
type DownPaymentType = 'NONE' | 'PERCENT_TOTAL' | 'PERCENT_RENT' | 'FIXED';
type Settings = {
  contractRequired: boolean; holdMinutes: number; maxDiscountPct: number; lateHourlyRate: number; maintenanceLookaheadDays: number; paymentVerification: boolean; allowAdminSelfVerification: boolean; autoVerifyCash: boolean;
  downPaymentType: DownPaymentType; downPaymentValue: number; checkinPaymentRule: 'FULL' | 'DOWN_PAYMENT'; cancelPaidPolicy: 'BLOCK' | 'FORFEIT' | 'REFUND' | 'CHOOSE';
  paymentMethods: string[]; stayNotices: boolean; webPopup: boolean;
};


export function VisitorsPage() {
  const units = useResource<Unit[]>('/units');
  const filters = useFilters();
  const list = useList<Visitor>(`/visitors?${filters.params}`);
  const [formKey, setFormKey] = useState(0);
  const [saved, setSaved] = useState<Visitor>();
  const [creating, setCreating] = useState(false);
  const save = useWrite((form: FormData) => post<Visitor>('/visitors', {
    unitId: Text(form, 'unitId'), name: Text(form, 'name'), purpose: Text(form, 'purpose'), vehiclePlate: Text(form, 'vehiclePlate') || undefined,
    phone: Text(form, 'phone') || undefined, idType: Text(form, 'idType') || undefined, idNumber: Text(form, 'idNumber') || undefined,
  }), ({ data }) => { setFormKey((key) => key + 1); setSaved({ ...data, unitNumber: units.data?.find((unit) => unit.id === data.unitId)?.number }); });
  const depart = useWrite((id: string) => post(`/visitors/${id}/check-out`));

  return <><PageHeader title="Buku tamu" subtitle="Catat tamu yang berkunjung ke unit penyewa. Untuk orang yang mau menyewa, pakai menu Buat booking."
    actions={<button className="btn p" onClick={() => { setSaved(undefined); save.reset(); setCreating(true); }}><Plus size={17} aria-hidden />Registrasi tamu</button>} />
    <div className="space-y-4">
      <Modal side open={creating} title="Registrasi tamu" description="Tamu dapat kartu ber-kode; kedatangannya otomatis masuk log pos jaga." onClose={() => { if (!save.isPending) setCreating(false); }}><Form key={formKey} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Catat kedatangan">
        <UnitField units={units.data} />
        <label>Nama tamu<input name="name" required minLength={2} maxLength={120} /></label>
        <label>Keperluan<input name="purpose" required minLength={2} maxLength={200} /></label>
        <label>Nomor kendaraan<input name="vehiclePlate" maxLength={20} style={{ textTransform: 'uppercase' }} /></label>
        <label>No. HP<input name="phone" type="tel" maxLength={30} /></label>
        <label>Identitas<select name="idType"><option value="">Tidak dicatat</option>{Object.entries(ID_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Nomor identitas<input name="idNumber" minLength={4} maxLength={40} placeholder="Hanya 4 digit terakhir yang disimpan" /></label>
      </Form>{saved && <div className="mt-3 flex flex-wrap items-center gap-3" role="status">
        <p className="text-sm text-primary">Kedatangan {saved.name} tercatat. Kode kartu tamu: <b>{saved.passCode}</b></p>
        <VisitorPassButton visitor={saved} />
        <button className="btn s" onClick={() => setCreating(false)}>Selesai</button>
      </div>}</Modal>
      <Card title="Daftar kunjungan"><ListFilters filters={filters} search="Nama, keperluan, plat, atau kode kartu" status={{ IN: 'Masih di dalam', OUT: 'Sudah keluar' }} periodLabel="Tanggal datang" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
        {depart.error && <ErrorState error={depart.error} />}
        <DataTable rows={list.result.data?.data ?? []} columns={[
          { label: 'Nama', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{[row.phone, row.idType && `${ID_TYPES[row.idType] ?? row.idType}${row.idNumberLast4 ? ` …${row.idNumberLast4}` : ''}`, row.vehiclePlate].filter(Boolean).join(' · ')}</p></> },
          { label: 'Unit', render: (row) => row.unitNumber },
          { label: 'Keperluan', render: (row) => row.purpose },
          { label: 'Masuk', render: (row) => new Date(row.arrivedAt).toLocaleString('id-ID') },
          { label: 'Keluar', render: (row) => row.departedAt ? new Date(row.departedAt).toLocaleString('id-ID') : '—' },
          { label: 'Status', render: (row) => <Chip color={row.departedAt ? '--gry' : '--grn'}>{row.departedAt ? 'Sudah keluar' : 'Masih di dalam'}</Chip> },
          { label: 'Kartu', render: (row) => row.passCode && <code>{row.passCode}</code> },
          { label: 'Aksi', render: (row) => !row.departedAt && <div className="flex flex-wrap gap-2">
            <button className="btn s" disabled={depart.isPending} onClick={() => depart.mutate(row.id)}>Catat keluar</button><VisitorPassButton visitor={row} />
          </div> },
        ]} />{list.pages}
      </QueryState></Card>
    </div>
  </>;
}

function UnitField({ units }: { units?: Unit[] }) {
  return <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>;
}

export function NotificationsPage() {
  const { can } = useAuth();
  const filters = useFilters();
  const list = useList<Notification>(`/notifications?${filters.params}`);
  const read = useWrite((id?: string) => post(id ? `/notifications/${id}/read` : '/notifications/read-all'));
  return <><PageHeader title="Notifikasi" actions={<button className="btn" disabled={read.isPending} onClick={() => read.mutate(undefined)}>Tandai semua dibaca</button>} />
    <Card><ListFilters filters={filters} status={{ UNREAD: 'Belum dibaca', READ: 'Sudah dibaca' }} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
      {read.error && <ErrorState error={read.error} />}
      <DataTable rows={list.result.data?.data ?? []} columns={[
        { label: 'Pesan', render: (row) => {
          const href = notificationHref(row.key, row.message);
          const weight = !row.readAt ? 'font-bold' : '';
          // Membuka halamannya berarti pesannya sudah dibaca.
          return href && canOpen(href.split('?')[0]!, can)
            ? <Link href={href} className={`notif-link ${weight}`} onClick={() => { if (!row.readAt) read.mutate(row.id); }}>{row.message}<ChevronRight size={16} aria-hidden /></Link>
            : <p className={weight}>{row.message}</p>;
        } },
        { label: 'Tanggal', render: (row) => fd(row.createdAt.slice(0, 10), true) },
        { label: 'Status', render: (row) => row.readAt ? 'Dibaca' : <button className="btn s" disabled={read.isPending} onClick={() => read.mutate(row.id)}>Tandai dibaca</button> },
      ]} />{list.pages}
    </QueryState></Card>
  </>;
}

export function SettingsPage() {
  const { can } = useAuth();
  return <>
    <PageHeader title="Pengaturan aplikasi" />
    <div className="space-y-5">
      <AppearanceSettings />
      <ChangePassword />
      {can('settings.manage') && <CompanySettings />}
      {can('settings.manage') && <SlaSettings />}
      {can('settings.manage') && <HousekeepingSettings />}
      {can('settings.manage') && <BuildingSettings />}
    </div>
  </>;
}

function CompanySettings() {
  const { data, isPending, error } = useResource<Settings>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', {
    contractRequired: form.has('contractRequired'),
    holdMinutes: NumberField(form, 'holdMinutes'), maxDiscountPct: NumberField(form, 'maxDiscountPct'),
    lateHourlyRate: NumberField(form, 'lateHourlyRate'), maintenanceLookaheadDays: NumberField(form, 'maintenanceLookaheadDays'),
    paymentVerification: form.has('paymentVerification'),
    // Dua pengecualian ini hanya tampil bila pemeriksaan aktif; saat tersembunyi nilainya dibiarkan.
    ...(form.has('paymentVerification') && { allowAdminSelfVerification: form.has('allowAdminSelfVerification'), autoVerifyCash: form.has('autoVerifyCash') }),
    downPaymentType: Text(form, 'downPaymentType'), downPaymentValue: Text(form, 'downPaymentType') === 'NONE' ? 0 : NumberField(form, 'downPaymentValue'),
    checkinPaymentRule: Text(form, 'checkinPaymentRule'), cancelPaidPolicy: Text(form, 'cancelPaidPolicy'),
    paymentMethods: form.getAll('paymentMethods').map(String), stayNotices: form.has('stayNotices'), webPopup: form.has('webPopup'),
  }));
  const [dpType, setDpType] = useState<DownPaymentType>();
  const [verifyChoice, setVerifyChoice] = useState<boolean>();
  const verification = verifyChoice ?? data?.paymentVerification ?? false;
  const type = dpType ?? data?.downPaymentType ?? 'NONE';
  const percent = type === 'PERCENT_TOTAL' || type === 'PERCENT_RENT';
  return <Card title="Booking dan pembayaran" subtitle="Aturan operasional untuk perusahaan Anda."><QueryState pending={isPending} error={error}>
      {data && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan pengaturan">
        <label>Batas hold (menit)<input name="holdMinutes" type="number" min={5} max={10080} defaultValue={data.holdMinutes} required /></label>
        <label>Diskon sebelum approval (%)<input name="maxDiscountPct" type="number" min={0} max={100} defaultValue={data.maxDiscountPct} required /></label>
        <label>Tarif terlambat (Rp/jam)<input name="lateHourlyRate" type="number" min={0} max={1000000000} defaultValue={data.lateHourlyRate} required /></label>
        <label>Jendela maintenance (hari)<input name="maintenanceLookaheadDays" type="number" min={0} max={365} defaultValue={data.maintenanceLookaheadDays} required /></label>
        <label className="md:col-span-2 flex items-center"><input name="contractRequired" type="checkbox" defaultChecked={data.contractRequired} />Wajibkan kontrak ditandatangani sebelum check-in</label>
        <label className="md:col-span-2 flex items-center"><input name="paymentVerification" type="checkbox" checked={verification} onChange={(event) => setVerifyChoice(event.target.checked)} />Pembayaran harus diperiksa petugas kedua sebelum invoice lunas</label>
        {verification && <><label className="md:col-span-2 ml-6 flex items-center"><input name="allowAdminSelfVerification" type="checkbox" defaultChecked={data.allowAdminSelfVerification} />Izinkan Admin verifikasi pembayaran yang dicatat sendiri</label>
        <label className="md:col-span-2 ml-6 flex items-center"><input name="autoVerifyCash" type="checkbox" defaultChecked={data.autoVerifyCash} />Pembayaran tunai langsung lunas, tanpa diperiksa petugas kedua</label></>}
        <fieldset className="md:col-span-2"><legend className="mb-1">Metode pembayaran yang diterima (sewa, iuran, fasilitas)</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">{Object.entries(PAYMENT_METHODS).map(([value, label]) => <label key={value} className="flex items-center">
            <input name="paymentMethods" type="checkbox" value={value} defaultChecked={data.paymentMethods.includes(value)} />{label}
          </label>)}</div>
          <p className="text-sm text-muted">Yang tidak dicentang tidak muncul saat mencatat pembayaran. Parkir di gerbang dan pengembalian uang tidak terpengaruh.</p>
        </fieldset>
        <h3 className="md:col-span-2 mt-2 border-t border-line pt-4 text-base font-semibold">Notifikasi</h3>
        <label className="md:col-span-2 flex items-center"><input name="stayNotices" type="checkbox" defaultChecked={data.stayNotices} />Kabari resepsionis lain dan lead housekeeping setiap ada check-in dan check-out</label>
        <label className="md:col-span-2 flex items-center"><input name="webPopup" type="checkbox" defaultChecked={data.webPopup} />Tampilkan notifikasi baru sebagai pop-up di halaman web petugas</label>
        <h3 className="md:col-span-2 mt-2 border-t border-line pt-4 text-base font-semibold">Uang muka (DP)</h3>
        <label>Jenis DP<select name="downPaymentType" value={type} onChange={(event) => setDpType(event.target.value as DownPaymentType)}>
          <option value="NONE">Tanpa DP (harus lunas)</option>
          <option value="PERCENT_TOTAL">Persen dari total booking (sewa + deposit)</option>
          <option value="PERCENT_RENT">Persen dari biaya sewa</option>
          <option value="FIXED">Nominal tetap</option>
        </select></label>
        {type !== 'NONE' ? <label>{percent ? 'Besar DP (%)' : 'Besar DP (Rp)'}
          <input key={type} name="downPaymentValue" type="number" required min={1} max={percent ? 100 : 1_000_000_000_000} step={1}
            defaultValue={type === data.downPaymentType ? data.downPaymentValue : percent ? 30 : 1_000_000} />
        </label> : <p className="self-end text-sm text-muted">Booking terkonfirmasi setelah sewa dan deposit lunas.</p>}
        <label>Syarat bayar untuk check-in<select name="checkinPaymentRule" defaultValue={data.checkinPaymentRule}>
          <option value="FULL">Sewa dan deposit harus lunas</option>
          <option value="DOWN_PAYMENT">Cukup DP (sisa dilunasi sebelum check-out)</option>
        </select></label>
        <label>Pembatalan booking yang sudah dibayar<select name="cancelPaidPolicy" defaultValue={data.cancelPaidPolicy}>
          <option value="BLOCK">Tidak boleh dibatalkan</option>
          <option value="FORFEIT">Boleh, pembayaran hangus</option>
          <option value="REFUND">Boleh, pembayaran dikembalikan penuh</option>
          <option value="CHOOSE">Boleh, petugas menentukan jumlah refund</option>
        </select></label>
        <p className="md:col-span-2 text-sm text-muted">Besar DP disimpan per booking saat tagihan terbit. Perubahan di sini hanya berlaku untuk booking berikutnya.</p>
      </Form>}
      {save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Pengaturan disimpan.</p>}
    </QueryState></Card>;
}
