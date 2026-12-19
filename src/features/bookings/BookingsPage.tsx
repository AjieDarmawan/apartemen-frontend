'use client';

import { lengthOf, type RentalType } from '@/features/pricing/types';
import type { UnitDetail, UnitRow } from '@/features/units/types';
import { UnitPicker } from '@/features/units/UnitPicker';
import { GuestPicker } from './GuestPicker';
import { useCallback, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, Plus, Printer, UserPlus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { Attachments } from '@/components/Attachments';
import { todayIn } from '@/lib/period';
import { QuickGuestDialog } from './QuickGuestDialog';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp as rupiah } from '@/lib/format';
import { CHARGEABLE_STATUSES, ManualChargeDialog } from '@/features/finance/ManualChargeDialog';
import { BookingPrintDialog } from './BookingPrintDialog';
import { CancelBookingDialog } from './CancelBookingDialog';
import { ContractDialog } from './ContractDialog';
import { ExtendDialog, EXTENDABLE_STATUSES } from './ExtendDialog';
import { BookingConflict } from './BookingConflict';
import { BookingCalendar, datePlus } from './BookingCalendar';
import { BOOKING_COLORS, BOOKING_STATUS, type Booking, type Guest, type Quote, type Unit } from './types';


/** Menu Booking: tab Daftar dan Kalender. Tab terbaca dari ?tab=kalender supaya bisa ditautkan. */
export function BookingsPage() {
  const router = useRouter();
  const calendar = useSearchParams().get('tab') === 'kalender';
  const tabs = <div className="tabs" role="tablist" aria-label="Tampilan booking">
    {[['', 'Daftar booking'], ['kalender', 'Kalender']].map(([value, label]) => <button key={value} type="button" role="tab"
      aria-selected={calendar === (value === 'kalender')} className={calendar === (value === 'kalender') ? 'on' : ''}
      onClick={() => router.replace(value ? `/booking?tab=${value}` : '/booking', { scroll: false })}>{label}</button>)}
  </div>;
  // key: filter dan halaman tiap tab mulai dari awal saat berpindah.
  return <BookingsView key={String(calendar)} calendar={calendar} tabs={tabs} />;
}

function BookingsView({ calendar, tabs }: { calendar: boolean; tabs: ReactNode }) {
  const { can, user } = useAuth();
  const [range, setRange] = useState(() => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: user?.company?.timezone ?? 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const iso = new Date().toISOString().slice(0, 10);
    const from = /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : iso;
    return { from, to: datePlus(from, 7) };
  });
  const filters = useFilters();
  const { params } = filters;
  if (calendar) {
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
  } else params.set('by', 'start');
  const { result, pages } = useList<Booking>('/bookings' + (calendar ? '/calendar' : '') + '?' + params);
  const [selected, setSelected] = useState<Booking>();
  const [contract, setContract] = useState<Booking>();
  const [charge, setCharge] = useState<Booking>();
  const [printBooking, setPrintBooking] = useState<Booking>();
  const [action, setAction] = useState<'submit' | 'approve'>();
  const [cancelling, setCancelling] = useState<Booking>();
  const [extending, setExtending] = useState<Booking>();
  const write = useWrite(async ({ booking, mode, reason }: { booking: Booking; mode: string; reason: string }) => {
    const response = await api<Booking>(`/bookings/${booking.id}/${mode}`, {
      method: 'POST', headers: { 'If-Match': String(booking.version) }, body: JSON.stringify({ reason }),
    });
    return response.data;
  }, () => setAction(undefined));
  return <>
    <PageHeader title="Daftar booking" subtitle="Periode sewa, unit, dan status reservasi."
      actions={can('booking.create') && <Link href="/booking/baru" className="btn p"><Plus size={16} />Buat booking</Link>} />
    {tabs}
    {calendar && <Card title="Periode tampilan" actions={<CalendarDays size={20} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Dari<input type="date" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} /></label>
        <label>Sampai (eksklusif)<input type="date" value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
      </div>
    </Card>}
    <div className="mt-4"><Card>
      <ListFilters filters={filters} search="Kode, penyewa, atau unit" status={BOOKING_STATUS} period={!calendar} periodLabel="Tanggal mulai sewa" />
      <QueryState pending={result.isPending} error={result.error}>
        {calendar && range.from && range.to && <BookingCalendar rows={result.data?.data ?? []} from={range.from} to={range.to} />}
        <DataTable rows={result.data?.data ?? []} columns={[
          { label: 'Kode', render: (row) => <Link href={`/booking/${row.id}`} className="whitespace-nowrap font-bold underline-offset-2 hover:underline">{row.code}</Link> },
          { label: 'Unit dan penyewa', render: (row) => <div className="booking-guest"><b>{row.guest.fullName}</b><small>Unit {row.unit.number}</small></div> },
          { label: 'Periode', render: (row) => <span className="whitespace-nowrap">{fd(row.startDate)} – {fd(row.endDate, true)}</span> },
          { label: 'Total', render: (row) => <span className="whitespace-nowrap tabular-nums">{rupiah(row.total)}</span> },
          { label: 'Status', render: (row) => <Chip color={BOOKING_COLORS[row.status] ?? '--gry'}>{BOOKING_STATUS[row.status] ?? row.status}</Chip> },
          { label: 'Aksi', render: (row) => <div className="booking-actions">
            <button className="btn s" onClick={() => setContract(row)}>Kontrak</button>
            <button className="btn s booking-print-action" onClick={() => setPrintBooking(row)}><Printer size={15} aria-hidden /> Cetak</button>
            {row.status === 'DRAFT' && can('booking.update') && <button className="btn s" onClick={() => { write.reset(); setSelected(row); setAction('submit'); }}>Ajukan</button>}
            {row.status === 'PENDING' && can('booking.discount') && <button className="btn s" onClick={() => { write.reset(); setSelected(row); setAction('approve'); }}>Setujui</button>}
            {can('booking.update') && EXTENDABLE_STATUSES.includes(row.status) && <button className="btn s" onClick={() => setExtending(row)}>Perpanjang</button>}
            {can('penalty.create') && (CHARGEABLE_STATUSES as readonly string[]).includes(row.status) && <button className="btn s" onClick={() => setCharge(row)}>Denda / biaya</button>}
            {can('booking.cancel') && ['DRAFT', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED'].includes(row.status) && <button className="btn s d" onClick={() => setCancelling(row)}>Batalkan</button>}
          </div> },
        ]} />
        {pages}
      </QueryState>
    </Card></div>
    {printBooking && <BookingPrintDialog booking={printBooking} company={user?.company?.name}
      status={BOOKING_STATUS[printBooking.status] ?? printBooking.status} onClose={() => setPrintBooking(undefined)} />}
    {contract && <ContractDialog booking={contract} onClose={() => setContract(undefined)} />}
    {charge && <ManualChargeDialog booking={charge} onClose={() => setCharge(undefined)} />}
    {extending && <ExtendDialog booking={extending} onClose={() => setExtending(undefined)} />}
    {cancelling && <CancelBookingDialog booking={cancelling} onClose={() => setCancelling(undefined)} />}
    <Modal open={Boolean(action)} title={selected?.code} onClose={() => setAction(undefined)}>
      {selected && action && <Form onSubmit={(form) => write.mutate({ booking: selected, mode: action, reason: Text(form, 'reason') })} pending={write.isPending} error={write.error}
        action={action === 'approve' ? 'Setujui booking' : 'Ajukan booking'}>
        <p>Proses booking untuk unit {selected.unit.number}.</p>
      </Form>}
    </Modal>
  </>;
}

export function BookingCreatePage() {
  const { can, user } = useAuth();
  const router = useRouter();
  const units = useResource<UnitRow[]>('/units');
  const [guestSearch, setGuestSearch] = useState('');
  const searchGuests = useCallback((text: string) => setGuestSearch(text), []);
  const guests = useResource<Guest[]>('/guests?pageSize=100&q=' + encodeURIComponent(guestSearch));
  const types = useResource<RentalType[]>('/rental-types');
  const active = types.data?.filter((type) => type.isActive) ?? [];
  const [pickedType, setPickedType] = useState('');
  const rentType = pickedType || active[0]?.id || 'CUSTOM';
  const rental = active.find((type) => type.id === rentType);
  const [estimate, setEstimate] = useState<{ input: Record<string, unknown>; data: Quote }>();
  const pricing = useWrite(async (input: Record<string, unknown>) => ({ input, data: (await post<Quote>('/bookings/quote', input)).data }), setEstimate);
  const save = useWrite((input: Record<string, unknown>) => post<Booking>('/bookings', input), ({ data }) => router.replace(`/booking/${data.id}`));
  const [guestId, setGuestId] = useState('');
  const [created, setCreated] = useState<Guest>();
  const [adding, setAdding] = useState(false);
  const today = todayIn(user?.company?.timezone);
  // Penyewa yang baru ditambahkan selalu ada di pilihan, walau di luar hasil pencarian.
  const options = [...(created ? [created] : []), ...(guests.data ?? []).filter((guest) => guest.status !== 'BLACKLISTED' && guest.id !== created?.id)];
  const [occupants, setOccupants] = useState(1);
  // Terkontrol supaya saran di kartu Ringkasan bisa mengganti unit atau tanggal langsung di form.
  const [unitId, setUnitId] = useState('');
  const unit = useResource<UnitDetail>(`/units/${unitId}`, !!unitId);
  const priced = unit.data?.pricing && new Set(unit.data.pricing.items.map((item) => item.rentalTypeId));
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const invalidate = () => setEstimate(undefined);

  function quote(form: FormData) {
    setEstimate(undefined);
    pricing.mutate({
      unitId: Text(form, 'unitId'), ...(rentType === 'CUSTOM' ? { rentType } : { rentalTypeId: rentType }), startDate: Text(form, 'startDate'),
      ...(rentType === 'CUSTOM' ? { endDate: Text(form, 'endDate') } : { quantity: NumberField(form, 'quantity') }),
      discount: NumberField(form, 'discount'), additionalCharges: NumberField(form, 'additionalCharges'),
    });
  }

  function applySuggestion(change: { unitId?: string; startDate?: string }) {
    if (!estimate) return;
    const input: Record<string, unknown> = { ...estimate.input, ...change };
    if (change.unitId) setUnitId(change.unitId);
    if (change.startDate) {
      setStartDate(change.startDate);
      if (rentType === 'CUSTOM') {
        input.endDate = datePlus(change.startDate, estimate.data.nights);
        setEndDate(String(input.endDate));
      }
    }
    setEstimate(undefined);
    save.reset();
    pricing.mutate(input);
  }

  return <>
    <PageHeader title="Buat booking" subtitle="Pilih unit dan periode, cek tarif, pilih penyewa. Setelah dibuat, Anda langsung masuk ke tagihannya." actions={<Link href="/booking" className="btn">Kembali</Link>} />
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card title="Unit dan periode">
          <QueryState pending={units.isPending || types.isPending} error={units.error ?? types.error}>
            <div onChange={invalidate}><Form onSubmit={quote} action="Cek ketersediaan dan tarif" error={pricing.error} pending={pricing.isPending}>
              <UnitPicker units={units.data?.filter((unit) => unit.status !== 'INACTIVE') ?? []} value={unitId} onChange={(id) => { setUnitId(id); invalidate(); }} />
              <label>Jenis sewa<select value={rentType} onChange={(event) => setPickedType(event.target.value)}>{active.map((type) => <option key={type.id} value={type.id} disabled={!!priced && !priced.has(type.id)}>{type.name}{priced && !priced.has(type.id) ? ' (harga belum diisi)' : ''}</option>)}<option value="CUSTOM">Periode khusus</option></select></label>
              <label>Mulai<input name="startDate" type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
              {rentType === 'CUSTOM' ? <label>Selesai<input name="endDate" type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label> : <label>Durasi{rental && ` (kali ${lengthOf(rental)})`}<input name="quantity" type="number" min={1} max={365} defaultValue={1} required /></label>}
              <label>Diskon (Rp)<input name="discount" type="number" min={0} defaultValue={0} /></label>
              <label>Biaya tambahan (Rp)<input name="additionalCharges" type="number" min={0} defaultValue={0} /></label>
            </Form></div>
          </QueryState>
        </Card>
        <Card title="Penyewa" actions={can('guest.manage') && <button type="button" className="btn s p" onClick={() => setAdding(true)}><UserPlus size={15} />Penyewa baru</button>}>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="md:col-span-2"><GuestPicker options={options} value={guestId} onChange={(guest) => setGuestId(guest?.id ?? '')} onSearch={searchGuests} loading={guests.isFetching}
              onCreate={can('guest.manage') ? (name) => { setGuestSearch(name); setAdding(true); } : undefined} /></div>
            <label>Jumlah penghuni<input type="number" min={1} max={100} value={occupants} onChange={(event) => setOccupants(event.target.valueAsNumber)} /></label>
            <label>Catatan<textarea maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          </div>
          {guests.error && <ErrorState error={guests.error} retry={() => void guests.refetch()} />}
          {guestId && <div className="mt-4 border-t border-line pt-4"><Attachments key={guestId} ownerType="GUEST" ownerId={guestId} heading="Dokumen identitas (opsional)" /></div>}
        </Card>
      </div>
      <div className="self-start lg:sticky lg:top-0">
        <Card title="Ringkasan">
          {estimate ? <div className="space-y-3">
            <p>{estimate.data.nights} malam · Check-out {fd(estimate.data.endDate, true)}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-2">
              <dt>Sewa</dt><dd>{rupiah(estimate.data.subtotal)}</dd>
              {estimate.data.discount > 0 && <><dt>Diskon</dt><dd>−{rupiah(estimate.data.discount)}</dd></>}
              {estimate.data.additionalCharges > 0 && <><dt>Biaya tambahan</dt><dd>{rupiah(estimate.data.additionalCharges)}</dd></>}
              <dt>Deposit</dt><dd>{rupiah(estimate.data.deposit)}</dd>
              <dt className="font-bold">Total</dt><dd className="font-bold">{rupiah(estimate.data.total)}</dd>
              {estimate.data.downPayment > 0 && <><dt>DP minimal</dt><dd>{rupiah(estimate.data.downPayment)}</dd></>}
            </dl>
            <p className="text-sm text-muted">{estimate.data.downPayment > 0
              ? `Booking terkonfirmasi setelah pembayaran mencapai ${rupiah(estimate.data.downPayment)}; sisanya ${rupiah(estimate.data.total - estimate.data.downPayment)} dilunasi kemudian.`
              : 'Booking terkonfirmasi setelah sewa dan deposit lunas.'}</p>
            {!estimate.data.available && <BookingConflict reason={estimate.data.reason} unitId={String(estimate.input.unitId)} units={units.data ?? []}
              startDate={String(estimate.input.startDate)} endDate={estimate.data.endDate} onApply={applySuggestion} />}
            {estimate.data.approvalRequired && <p>Diskon membutuhkan persetujuan.</p>}
            {!guestId && <p className="text-sm font-bold">Pilih penyewa dulu di kartu Penyewa untuk melanjutkan.</p>}
            {guestId && !(occupants > 0) && <p className="text-sm font-bold">Isi jumlah penghuni minimal 1.</p>}
            {save.error && <ErrorState error={save.error} />}
            <div className="flex flex-wrap gap-2">
              <button className="btn p" disabled={save.isPending || !estimate.data.available || !guestId || !(occupants > 0)} onClick={() => save.mutate({ ...estimate.input, guestId, occupantsCount: occupants, notes })}>Buat booking</button>
              <button className="btn" disabled={save.isPending || !guestId || !(occupants > 0)} onClick={() => save.mutate({ ...estimate.input, guestId, occupantsCount: occupants, notes, draft: true })}>Simpan draft</button>
            </div>
          </div> : <p className="text-muted">Tarif muncul setelah periode diperiksa.</p>}
        </Card>
      </div>
    </div>
    {adding && <QuickGuestDialog name={guestSearch} onClose={() => setAdding(false)} onCreated={(guest) => { setCreated(guest); setGuestId(guest.id); setAdding(false); }} />}
  </>;
}
