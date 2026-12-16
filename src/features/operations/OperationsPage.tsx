'use client';

import { PRIORITIES, TICKET_STATUS } from './labels';
import { useState } from 'react';
import { Card, Chip, ErrorState, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ChangePassword } from '@/features/settings/ChangePassword';
import { SlaSettings } from '@/features/frontoffice/SlaSettings';
import { Attachments } from '@/components/Attachments';
import { AppearanceSettings } from '@/features/settings/AppearanceSettings';
import { fd, rp } from '@/lib/format';
import type { Unit } from '@/features/bookings/types';

type Visitor = { id: string; name: string; unitNumber?: string; purpose: string; arrivedAt: string; departedAt?: string };
type Ticket = { id: string; unitNumber?: string; description: string; priority: string; status: string; cost: number; createdAt: string };
type Notification = { id: string; message: string; readAt?: string; createdAt: string };
type DownPaymentType = 'NONE' | 'PERCENT_TOTAL' | 'PERCENT_RENT' | 'FIXED';
type Settings = {
  contractRequired: boolean; holdMinutes: number; maxDiscountPct: number; lateHourlyRate: number; maintenanceLookaheadDays: number; paymentVerification: boolean; allowAdminSelfVerification: boolean; autoVerifyCash: boolean;
  downPaymentType: DownPaymentType; downPaymentValue: number; checkinPaymentRule: 'FULL' | 'DOWN_PAYMENT'; cancelPaidPolicy: 'BLOCK' | 'FORFEIT' | 'REFUND' | 'CHOOSE';
};

const PRIORITY_COLORS: Record<string, string> = { LOW: '--gry', NORMAL: '--blu', HIGH: '--amb', URGENT: '--red' };
const TICKET_COLORS: Record<string, string> = {
  OPEN: '--red', ASSIGNED: '--vio', IN_PROGRESS: '--blu', WAITING_PARTS: '--amb', COMPLETED: '--cya', VERIFIED: '--grn', CLOSED: '--gry',
};
const transitions: Record<string, [string, string][]> = {
  OPEN: [['ASSIGNED', 'Ambil tiket']], ASSIGNED: [['IN_PROGRESS', 'Mulai']],
  IN_PROGRESS: [['WAITING_PARTS', 'Tunggu suku cadang'], ['COMPLETED', 'Selesai dikerjakan']],
  WAITING_PARTS: [['IN_PROGRESS', 'Lanjutkan']], COMPLETED: [['VERIFIED', 'Verifikasi']], VERIFIED: [['CLOSED', 'Tutup tiket']],
};

export function VisitorsPage() {
  const units = useResource<Unit[]>('/units');
  const filters = useFilters();
  const list = useList<Visitor>(`/visitors?${filters.params}`);
  const save = useWrite((form: FormData) => post('/visitors', { unitId: Text(form, 'unitId'), name: Text(form, 'name'), purpose: Text(form, 'purpose'), vehiclePlate: Text(form, 'vehiclePlate') }));
  const depart = useWrite((id: string) => post(`/visitors/${id}/check-out`));

  return <><PageHeader title="Buku tamu" subtitle="Catat tamu yang berkunjung ke unit penyewa. Untuk orang yang mau menyewa, buat Booking baru." />
    <div className="space-y-4">
      <Card title="Registrasi tamu"><Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Catat kedatangan">
        <UnitField units={units.data} />
        <label>Nama tamu<input name="name" required minLength={2} maxLength={120} /></label>
        <label>Keperluan<input name="purpose" required minLength={2} maxLength={200} /></label>
        <label>Nomor kendaraan<input name="vehiclePlate" maxLength={20} /></label>
      </Form>{save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Kedatangan tercatat.</p>}</Card>
      <Card title="Daftar kunjungan"><ListFilters filters={filters} search="Nama atau keperluan" status={{ IN: 'Masih di dalam', OUT: 'Sudah keluar' }} periodLabel="Tanggal datang" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
        {depart.error && <ErrorState error={depart.error} />}
        <DataTable rows={list.result.data?.data ?? []} columns={[
          { label: 'Nama', render: (row) => <b>{row.name}</b> }, { label: 'Unit', render: (row) => row.unitNumber },
          { label: 'Keperluan', render: (row) => row.purpose },
          { label: 'Masuk', render: (row) => new Date(row.arrivedAt).toLocaleString('id-ID') },
          { label: 'Keluar', render: (row) => row.departedAt ? new Date(row.departedAt).toLocaleString('id-ID') : '—' },
          { label: 'Status', render: (row) => <Chip color={row.departedAt ? '--gry' : '--grn'}>{row.departedAt ? 'Sudah keluar' : 'Masih di dalam'}</Chip> },
          { label: 'Aksi', render: (row) => !row.departedAt && <button className="btn s" disabled={depart.isPending} onClick={() => depart.mutate(row.id)}>Catat keluar</button> },
        ]} />{list.pages}
      </QueryState></Card>
    </div>
  </>;
}

function UnitField({ units }: { units?: Unit[] }) {
  return <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>;
}

export function MaintenancePage() {
  const { can } = useAuth();
  const units = useResource<Unit[]>('/units');
  const filters = useFilters({}, 'priority');
  const list = useList<Ticket>(`/maintenance-tickets?${filters.params}`);
  const save = useWrite((form: FormData) => post('/maintenance-tickets', { unitId: Text(form, 'unitId'), description: Text(form, 'description'), priority: Text(form, 'priority') }));
  const transition = useWrite(({ id, status }: { id: string; status: string }) => post(`/maintenance-tickets/${id}/transition`, { status }));
  const [costTicket, setCostTicket] = useState<Ticket>();
  const [photoTicket, setPhotoTicket] = useState<Ticket>();
  const cost = useWrite((form: FormData) => post(`/maintenance-tickets/${costTicket!.id}/costs`, { amount: NumberField(form, 'amount'), reason: Text(form, 'reason') }), () => setCostTicket(undefined));

  return <><PageHeader title="Maintenance" subtitle="Pantau perbaikan unit, penugasan, dan biaya." />
    <div className="space-y-4">
      {can('maintenance.create') && <Card title="Tiket baru"><Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Buat tiket">
        <UnitField units={units.data} />
        <label>Prioritas<select name="priority" defaultValue="NORMAL"><option value="LOW">Rendah</option><option value="NORMAL">Normal</option><option value="HIGH">Tinggi</option><option value="URGENT">Mendesak</option></select></label>
        <label className="md:col-span-2">Masalah<textarea name="description" required minLength={3} maxLength={600} /></label>
      </Form>{save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Tiket dibuat.</p>}</Card>}
      <Card title="Daftar tiket"><ListFilters filters={filters} search="Masalah" status={TICKET_STATUS} kind={{ label: 'Prioritas', options: PRIORITIES }} periodLabel="Tanggal lapor" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
        {transition.error && <ErrorState error={transition.error} />}
        <DataTable rows={list.result.data?.data ?? []} columns={[
          { label: 'Unit', render: (row) => row.unitNumber }, { label: 'Masalah', render: (row) => row.description },
          { label: 'Dilaporkan', render: (row) => new Date(row.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) },
          { label: 'Prioritas', render: (row) => <Chip color={PRIORITY_COLORS[row.priority] ?? '--gry'}>{PRIORITIES[row.priority] ?? row.priority}</Chip> },
          { label: 'Status', render: (row) => <Chip color={TICKET_COLORS[row.status] ?? '--gry'}>{TICKET_STATUS[row.status] ?? row.status}</Chip> },
          { label: 'Biaya', render: (row) => rp(row.cost) },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => setPhotoTicket(row)}>Foto</button>
            {can('maintenance.manage') && transitions[row.status]?.map(([status, label]) => <button className="btn s" key={status} disabled={transition.isPending} onClick={() => transition.mutate({ id: row.id, status })}>{label}</button>)}
            {can('maintenance.manage') && row.status !== 'CLOSED' && <button className="btn s" onClick={() => { cost.reset(); setCostTicket(row); }}>Tambah biaya</button>}
          </div> },
        ]} />{list.pages}
      </QueryState></Card>
      {costTicket && <Card title={`Biaya unit ${costTicket.unitNumber}`} actions={<button className="btn s" onClick={() => setCostTicket(undefined)}>Tutup</button>}><Form onSubmit={(form) => cost.mutate(form)} pending={cost.isPending} error={cost.error} action="Simpan biaya">
        <label>Jumlah (Rp)<input name="amount" required type="number" min={1} /></label><label>Keterangan<input name="reason" required minLength={3} maxLength={300} /></label>
      </Form></Card>}
    </div>
    <Modal open={!!photoTicket} title={photoTicket && `Foto perbaikan unit ${photoTicket.unitNumber}`} onClose={() => setPhotoTicket(undefined)}>
      {photoTicket && <div className="space-y-3">
        <p className="text-sm text-muted">{photoTicket.description}</p>
        <p className="text-sm text-muted">Unggah <b>Foto sebelum</b> saat melapor, dan <b>Foto sesudah</b> setelah perbaikan sebagai bukti ke pelapor dan pemilik.</p>
        <Attachments ownerType="MAINTENANCE_TICKET" ownerId={photoTicket.id} readOnly={photoTicket.status === 'CLOSED'} addOnly={photoTicket.status === 'VERIFIED'} />
      </div>}
    </Modal>
  </>;
}

export function NotificationsPage() {
  const filters = useFilters();
  const list = useList<Notification>(`/notifications?${filters.params}`);
  const read = useWrite((id?: string) => post(id ? `/notifications/${id}/read` : '/notifications/read-all'));
  return <><PageHeader title="Notifikasi" actions={<button className="btn" disabled={read.isPending} onClick={() => read.mutate(undefined)}>Tandai semua dibaca</button>} />
    <Card><ListFilters filters={filters} status={{ UNREAD: 'Belum dibaca', READ: 'Sudah dibaca' }} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
      {read.error && <ErrorState error={read.error} />}
      <DataTable rows={list.result.data?.data ?? []} columns={[
        { label: 'Pesan', render: (row) => <p className={!row.readAt ? 'font-bold' : ''}>{row.message}</p> },
        { label: 'Tanggal', render: (row) => fd(row.createdAt.slice(0, 10), true) },
        { label: 'Status', render: (row) => row.readAt ? 'Dibaca' : <button className="btn s" disabled={read.isPending} onClick={() => read.mutate(row.id)}>Tandai dibaca</button> },
      ]} />{list.pages}
    </QueryState></Card>
  </>;
}

export function SettingsPage() {
  const { can } = useAuth();
  return <>
    <PageHeader title="Pengaturan" />
    <div className="space-y-5">
      <AppearanceSettings />
      <ChangePassword />
      {can('settings.manage') && <CompanySettings />}
      {can('settings.manage') && <SlaSettings />}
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
