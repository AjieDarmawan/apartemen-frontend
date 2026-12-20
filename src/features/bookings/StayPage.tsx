'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Card, Chip, ErrorState, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ApiError, get, post } from '@/lib/api';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { useAuth } from '@/lib/auth';
import { daysBetween, todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import { Attachments } from '@/components/Attachments';
import { InspectionItems, inspectionPayload, newItem, type Condition, type InspectionItem } from './InspectionItems';
import { AppAccess } from '@/features/residents/AppAccess';
import type { Booking, BookingDetail } from './types';

type Preview = { balance: number; penalty: number; refund: number; deduction: number; additionalInvoice: number; outstanding: number };

/** Status menurut jadwal: yang lewat jadwal harus langsung terlihat. */
function stayState(booking: Booking, arriving: boolean, today: string) {
  if (booking.status === 'CHECKED_OUT' || booking.status === 'COMPLETED') return { label: 'Sudah check-out', color: '--gry' };
  const days = daysBetween(today, (arriving ? booking.startDate : booking.endDate).slice(0, 10));
  if (arriving) {
    if (booking.status === 'CHECKED_IN') return { label: 'Sedang menginap', color: '--grn' };
    if (days < 0) return { label: `Terlambat ${-days} hari`, color: '--red' };
    return days === 0 ? { label: 'Check-in hari ini', color: '--amb' } : { label: `${days} hari lagi`, color: '--blu' };
  }
  if (days < 0) return { label: `Lewat ${-days} hari`, color: '--red' };
  return days === 0 ? { label: 'Check-out hari ini', color: '--amb' } : { label: `Menginap, sisa ${days} hari`, color: '--grn' };
}

/** Setelah check-in: buat kode aplikasi Penghuni, lalu cetak atau kirim ke penyewa. */
function InviteAfterCheckIn({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const detail = useResource<BookingDetail>(`/bookings/${booking.id}`);
  const guest = detail.data?.guest;
  return <Modal open title={`Check-in selesai · unit ${booking.unit.number}`} description="Buat kode aplikasi untuk penyewa. Di HP, penyewa tinggal memasukkan kode dan membuat kata sandi." onClose={onClose}>
    <QueryState pending={detail.isPending} error={detail.error}>
      {guest && <div className="space-y-4">
        <AppAccess person={{ guestId: booking.guestId }} name={guest.fullName} email={guest.email} phone={guest.phone} unit={booking.unit.number} />
        <button className="btn" onClick={onClose}>Selesai</button>
      </div>}
    </QueryState>
  </Modal>;
}

export function StayPage({ direction }: { direction: 'in' | 'out' }) {
  const arriving = direction === 'in';
  const [selected, setSelected] = useState<Booking>();
  const [invite, setInvite] = useState<Booking>();
  const [preview, setPreview] = useState<{ data: Preview; input: Record<string, unknown> }>();
  const [items, setItems] = useState<InspectionItem[]>([]);
  // Isi unit yang sudah didata menjadi daftar periksa awal. Barang yang memang sudah rusak/hilang tidak ditagihkan ke penyewa ini.
  const inventory = useWrite(async (unitId: string) => (await get<{ items: { name: string; qty: number; replacementPrice: number; condition: Condition }[] }>(`/units/${unitId}/inventory`)).data,
    ({ items: rows }) => setItems((current) => current.length ? current : rows.map((row) => ({ ...newItem(row.name), condition: row.condition, qty: row.qty, price: row.replacementPrice }))));
  const changeItems = (next: InspectionItem[]) => { setItems(next); setPreview(undefined); };
  const { user, can } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const pending = arriving ? 'CONFIRMED' : 'CHECKED_IN';
  const filters = useFilters({ status: pending }, 'type', useSearchParams().get('q') ?? '');
  filters.params.set('by', arriving ? 'start' : 'end');
  // Yang belum diproses: jadwal terdekat/terlewat di atas. Riwayat: terbaru di atas.
  filters.params.set('sort', filters.values.status === pending ? 'asc' : 'desc');
  const { result, pages } = useList<Booking>(`/bookings?${filters.params}`);
  const write = useWrite((input: Record<string, unknown>) => post(`/bookings/${selected!.id}/check-${direction}`, input), () => {
    if (arriving && can('resident.manage')) setInvite(selected);
    setSelected(undefined);
  });
  const estimate = useWrite(async (input: Record<string, unknown>) => ({
    input, data: (await post<Preview>(`/bookings/${selected!.id}/check-out/preview`, input)).data,
  }), setPreview);

  // Syarat yang boleh dikecualikan (jadwal, kontrak, pembayaran, unit siap) bisa diteruskan atasan dengan alasan.
  const blocked = write.error instanceof ApiError && write.error.code === 'CHECKIN_REQUIREMENTS_NOT_MET' ? write.error.details as { reasons?: string[]; overridable?: boolean } | undefined : undefined;
  const overridable = Boolean(blocked?.overridable);

  return <>
    <PageHeader title={arriving ? 'Check-in' : 'Check-out'} subtitle={arriving ? 'Booking terkonfirmasi yang siap diproses.' : 'Selesaikan inspeksi, kunci, dan deposit penyewa.'} />
    <Card><ListFilters filters={filters} search="Kode, penyewa, atau unit" statusAll={null} periodLabel={arriving ? 'Jadwal check-in' : 'Jadwal check-out'}
      status={arriving
        ? [['CONFIRMED', 'Belum check-in'], ['CHECKED_IN', 'Sedang menginap'], ['CHECKED_OUT,COMPLETED', 'Sudah check-out'], ['CONFIRMED,CHECKED_IN,CHECKED_OUT,COMPLETED', 'Semua status']]
        : [['CHECKED_IN', 'Belum check-out'], ['CHECKED_OUT,COMPLETED', 'Sudah check-out'], ['CHECKED_IN,CHECKED_OUT,COMPLETED', 'Semua status']]} />
      <QueryState pending={result.isPending} error={result.error}>
      <DataTable rows={result.data?.data ?? []} columns={[
        { label: 'Booking', render: (row) => <Link href={`/booking/${row.id}`} className="whitespace-nowrap font-bold underline-offset-2 hover:underline">{row.code}</Link> },
        { label: 'Penyewa', render: (row) => row.guest.fullName },
        { label: 'Unit', render: (row) => row.unit.number },
        { label: 'Check-in', render: (row) => fd(row.startDate, true) },
        { label: 'Check-out', render: (row) => fd(row.endDate, true) },
        { label: 'Status', render: (row) => { const state = stayState(row, arriving, today); return <Chip color={state.color}>{state.label}</Chip>; } },
        { label: 'Aksi', render: (row) => row.status === pending && <button className="btn s p" onClick={() => { write.reset(); estimate.reset(); setPreview(undefined); setItems([]); setSelected(row); if (can('unit.view')) inventory.mutate(row.unitId); }}>Proses</button> },
      ]} />
      {pages}
    </QueryState></Card>
    <Modal open={!!selected} onClose={() => { if (!write.isPending && !estimate.isPending) setSelected(undefined); }} title={selected && `${arriving ? 'Check-in' : 'Check-out'} ${selected.code}`} wide>
      {arriving ? <div className="space-y-4">
        {/* Di luar <form> check-in: input lampiran tidak boleh ikut mengirim check-in. */}
        {selected && <div className="rounded-panel border border-line p-3"><Attachments ownerType="GUEST" ownerId={selected.guestId} heading="Dokumen identitas penyewa" /></div>}
        <Form pending={write.isPending} error={write.error} onSubmit={(form) => write.mutate({
        identityVerified: form.has('identityVerified'), keysCount: NumberField(form, 'keysCount'), accessCard: Text(form, 'accessCard') || undefined,
        items: inspectionPayload(items),
        ...(overridable && Text(form, 'overrideReason') ? { override: { reason: Text(form, 'overrideReason') } } : {}),
      })} action={overridable ? 'Check-in dengan pengecualian' : 'Selesaikan check-in'}>
        <label>Jumlah kunci<input name="keysCount" type="number" min={0} max={20} defaultValue={1} required /></label>
        <label>Nomor kartu akses<input name="accessCard" maxLength={40} placeholder="Pisahkan dengan koma bila lebih dari satu" /></label>
        <InspectionItems items={items} onChange={setItems} charges={false} />
        <label className="flex items-center"><input name="identityVerified" type="checkbox" required />Identitas sudah diverifikasi</label>
        {overridable && <label className="md:col-span-2">Alasan pengecualian (dicatat di audit log)
          <textarea name="overrideReason" minLength={5} maxLength={300} required placeholder="Mis. tamu datang sehari lebih awal, unit sudah dicek SPV" />
        </label>}
        {blocked && !overridable && blocked.reasons?.length ? <p className="text-sm text-muted md:col-span-2">
          {can('checkin.override') ? 'Syarat ini tidak bisa dikecualikan. Selesaikan dulu, lalu coba lagi.' : 'Minta SPV atau admin memproses check-in ini bila perlu pengecualian.'}
        </p> : null}
      </Form></div> : <div className="space-y-4" onChange={() => setPreview(undefined)}>
        <Form pending={estimate.isPending || write.isPending} error={estimate.error} action="Hitung settlement" onSubmit={(form) => estimate.mutate({
          lateHours: NumberField(form, 'lateHours'), cleaning: NumberField(form, 'cleaning'), nextStatus: Text(form, 'nextStatus'),
          keysReturned: form.has('keysReturned'), cardReturned: form.has('cardReturned'),
          items: inspectionPayload(items),
        })}>
          <label>Terlambat (jam)<input name="lateHours" type="number" min={0} max={240} defaultValue={0} /></label>
          <label>Biaya cleaning (Rp)<input name="cleaning" type="number" min={0} defaultValue={0} /></label>
          <label>Status unit<select name="nextStatus"><option value="CLEANING">Sedang dibersihkan</option><option value="MAINTENANCE">Sedang diperbaiki</option></select></label>
          <label className="flex items-center"><input name="keysReturned" type="checkbox" />Kunci dikembalikan</label>
          <label className="flex items-center"><input name="cardReturned" type="checkbox" />Kartu dikembalikan</label>
          <InspectionItems items={items} onChange={changeItems} />
        </Form>
        {preview && <div className="space-y-3 rounded-panel border border-line p-4">
          <dl className="grid grid-cols-[1fr_auto] gap-2">
            {([['Saldo deposit', 'balance'], ['Denda', 'penalty'], ['Potongan', 'deduction'], ['Dikembalikan ke penyewa', 'refund'], ['Invoice denda', 'additionalInvoice'], ['Tagihan belum dibayar', 'outstanding']] as const).map(([label, key]) => <div className="contents" key={key}><dt>{label}</dt><dd>{rp(preview.data[key])}</dd></div>)}
          </dl>
          {write.error && <ErrorState error={write.error} />}
          <button className="btn p" disabled={write.isPending || preview.data.outstanding > 0} onClick={() => write.mutate(preview.input)}>Selesaikan check-out</button>
        </div>}
      </div>}
    </Modal>
    {invite && <InviteAfterCheckIn booking={invite} onClose={() => setInvite(undefined)} />}
  </>;
}
