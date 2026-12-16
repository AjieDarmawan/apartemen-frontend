'use client';

import { useState } from 'react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { FACILITY_KINDS, FACILITY_MODES } from './labels';

export type Facility = {
  id: string; propertyId: string; name: string; kind: string; mode: string; capacity: number; location: string | null; openMinute: number; closeMinute: number;
  openTime: string; closeTime: string; slotMinutes: number; maxMinutes: number; advanceDays: number; pricePerHour: number; requiresApproval: boolean; rules: string | null; isActive: boolean;
};
type Closure = { id: string; facility: { name: string }; fromDate: string; toDate: string; startTime: string; endTime: string; reason: string };

/** Kelola fasilitas dan penutupan sementara (perawatan, acara gedung). */
export function FacilitiesTab() {
  const toast = useToast();
  const facilities = useResource<Facility[]>('/facilities');
  const closures = useResource<Closure[]>('/facility-closures');
  const [editing, setEditing] = useState<Facility | 'new'>();
  const [closing, setClosing] = useState(false);
  const toggle = useWrite((row: Facility) => patch(`/facilities/${row.id}`, { isActive: !row.isActive }), () => toast('Status fasilitas diubah'));
  const reopen = useWrite((id: string) => post(`/facility-closures/${id}/cancel`), () => toast('Penutupan dibatalkan'));

  return <div className="space-y-4">
    <Card title="Fasilitas" actions={<button className="btn p" onClick={() => setEditing('new')}>Tambah fasilitas</button>}>
      <QueryState pending={facilities.isPending} error={facilities.error ?? toggle.error}>
        <DataTable rows={facilities.data ?? []} empty="Belum ada fasilitas" columns={[
          { label: 'Fasilitas', render: (row) => <><b>{row.name}</b>{!row.isActive && <> <Chip color="--gry">Nonaktif</Chip></>}<p className="text-xs text-muted">{FACILITY_KINDS[row.kind]}{row.location && ` · ${row.location}`}</p></> },
          { label: 'Jam & slot', render: (row) => <>{row.openTime}–{row.closeTime}<p className="text-xs text-muted">slot {row.slotMinutes} mnt · maks. {row.maxMinutes / 60} jam · {row.advanceDays} hari ke depan</p></> },
          { label: 'Kapasitas', render: (row) => <>{row.capacity} orang<p className="text-xs text-muted">{row.mode === 'SHARED' ? 'Dipakai bersama' : 'Eksklusif'}</p></> },
          { label: 'Tarif', render: (row) => <>{row.pricePerHour ? `${rp(row.pricePerHour)}/jam` : 'Gratis'}{row.requiresApproval && <p className="text-xs text-muted">Perlu persetujuan</p>}</> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div> },
        ]} />
      </QueryState>
    </Card>
    <Card title="Penutupan sementara" subtitle="Selama ditutup, fasilitas tidak bisa dipesan. Reservasi yang sudah ada harus dibatalkan atau dipindah dulu."
      actions={<button className="btn" disabled={!facilities.data?.length} onClick={() => setClosing(true)}>Tutup fasilitas</button>}>
      <QueryState pending={closures.isPending} error={closures.error ?? reopen.error}>
        <DataTable rows={closures.data ?? []} empty="Tidak ada penutupan" columns={[
          { label: 'Fasilitas', render: (row) => <b>{row.facility.name}</b> },
          { label: 'Waktu', render: (row) => row.fromDate === row.toDate ? `${fd(row.fromDate, true)} · ${row.startTime}–${row.endTime}` : `${fd(row.fromDate, true)} ${row.startTime} – ${fd(row.toDate, true)} ${row.endTime}` },
          { label: 'Alasan', render: (row) => row.reason },
          { label: 'Aksi', render: (row) => <button className="btn s" disabled={reopen.isPending} onClick={() => reopen.mutate(row.id)}>Buka lagi</button> },
        ]} />
      </QueryState>
    </Card>
    {editing && <FacilityDialog facility={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    {closing && <ClosureDialog facilities={(facilities.data ?? []).filter((row) => row.isActive)} onClose={() => setClosing(false)} />}
  </div>;
}

function FacilityDialog({ facility, onClose }: { facility?: Facility; onClose: () => void }) {
  const toast = useToast();
  const { can } = useAuth();
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const save = useWrite((form: FormData) => {
    const input = {
      name: Text(form, 'name'), kind: Text(form, 'kind'), mode: Text(form, 'mode'), capacity: NumberField(form, 'capacity'), location: Text(form, 'location'),
      openTime: Text(form, 'openTime'), closeTime: Text(form, 'closeTime') === '00:00' ? '24:00' : Text(form, 'closeTime'), slotMinutes: NumberField(form, 'slotMinutes'),
      maxMinutes: NumberField(form, 'maxHours') * 60, advanceDays: NumberField(form, 'advanceDays'), pricePerHour: NumberField(form, 'pricePerHour'),
      requiresApproval: form.get('requiresApproval') === 'on', rules: Text(form, 'rules'),
    };
    return facility ? patch(`/facilities/${facility.id}`, input) : post('/facilities', { ...input, propertyId: Text(form, 'propertyId') });
  }, () => { toast(facility ? 'Fasilitas disimpan' : 'Fasilitas ditambahkan'); onClose(); });
  return <Modal open title={facility ? `Ubah ${facility.name}` : 'Tambah fasilitas'} onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? properties.error} action="Simpan fasilitas">
      {!facility && <label>Properti<select name="propertyId" required>{properties.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
      <label>Nama<input name="name" required minLength={2} maxLength={80} defaultValue={facility?.name} placeholder="Meeting room lt. 2" /></label>
      <label>Jenis<select name="kind" defaultValue={facility?.kind ?? 'MEETING_ROOM'}>{Object.entries(FACILITY_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Cara pakai<select name="mode" defaultValue={facility?.mode ?? 'EXCLUSIVE'}>{Object.entries(FACILITY_MODES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Kapasitas (orang)<input name="capacity" type="number" required min={1} max={10000} defaultValue={facility?.capacity ?? 10} /></label>
      <label>Lokasi<input name="location" maxLength={120} defaultValue={facility?.location ?? ''} placeholder="Lantai 2, tower A" /></label>
      <label>Jam buka<input name="openTime" type="time" required defaultValue={facility?.openTime ?? '08:00'} /></label>
      <label>Jam tutup<input name="closeTime" type="time" required defaultValue={facility?.closeTime === '24:00' ? '00:00' : facility?.closeTime ?? '22:00'} /></label>
      <label>Durasi slot<select name="slotMinutes" defaultValue={facility?.slotMinutes ?? 60}>{[15, 30, 60, 120].map((value) => <option key={value} value={value}>{value} menit</option>)}</select></label>
      <label>Maksimal per reservasi (jam)<input name="maxHours" type="number" required min={0.25} max={24} step={0.25} defaultValue={(facility?.maxMinutes ?? 180) / 60} /></label>
      <label>Bisa dipesan sampai (hari ke depan)<input name="advanceDays" type="number" required min={0} max={365} defaultValue={facility?.advanceDays ?? 30} /></label>
      <label>Tarif per jam (Rp, 0 = gratis)<input name="pricePerHour" type="number" required min={0} defaultValue={facility?.pricePerHour ?? 0} /></label>
      <label className="flex items-center gap-2 md:col-span-2"><input name="requiresApproval" type="checkbox" defaultChecked={facility?.requiresApproval} />Reservasi perlu persetujuan SPV/admin</label>
      <label className="md:col-span-2">Aturan pemakaian<textarea name="rules" rows={3} maxLength={2000} defaultValue={facility?.rules ?? ''} placeholder="Mis. wajib memakai pakaian renang, anak di bawah 12 tahun didampingi" /></label>
    </Form>
  </Modal>;
}

function ClosureDialog({ facilities, onClose }: { facilities: Facility[]; onClose: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const [allDay, setAllDay] = useState(true);
  const save = useWrite((form: FormData) => post('/facility-closures', {
    facilityId: Text(form, 'facilityId'), from: Text(form, 'from'), to: Text(form, 'to'), reason: Text(form, 'reason'),
    ...(allDay ? {} : { startTime: Text(form, 'startTime'), endTime: Text(form, 'endTime') }),
  }), () => { toast('Fasilitas ditutup'); onClose(); });
  return <Modal open title="Tutup fasilitas sementara" onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Tutup fasilitas">
      <label>Fasilitas<select name="facilityId" required>{facilities.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label>Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Kuras kolam, perbaikan AC" /></label>
      <label>Dari tanggal<input name="from" type="date" required min={today} defaultValue={today} /></label>
      <label>Sampai tanggal<input name="to" type="date" required min={today} defaultValue={today} /></label>
      <label className="flex items-center gap-2 md:col-span-2"><input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} />Sepanjang hari</label>
      {!allDay && <>
        <label>Mulai jam (tanggal awal)<input name="startTime" type="time" required defaultValue="08:00" /></label>
        <label>Sampai jam (tanggal akhir)<input name="endTime" type="time" required defaultValue="12:00" /></label>
      </>}
    </Form>
  </Modal>;
}
