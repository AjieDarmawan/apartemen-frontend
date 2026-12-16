'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarDays, Plus, Printer } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp as rupiah } from '@/lib/format';
import { CHARGEABLE_STATUSES, ManualChargeDialog } from '@/features/finance/ManualChargeDialog';
import { BookingPrintDialog } from './BookingPrintDialog';
import { CancelBookingDialog } from './CancelBookingDialog';
import { ContractDialog } from './ContractDialog';
import { ExtendDialog, EXTENDABLE_STATUSES } from './ExtendDialog';
import { BookingCalendar, datePlus } from './BookingCalendar';
import { BOOKING_STATUS, type Booking, type Guest, type Quote, type Unit } from './types';


export function BookingsPage({ calendar = false }: { calendar?: boolean }) {
  const { can, user } = useAuth();
  const [range, setRange] = useState(() => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: user?.company?.timezone ?? 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const iso = new Date().toISOString().slice(0, 10);
    const from = /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : iso;
    return calendar ? { from, to: datePlus(from, 7) } : { from: '', to: '' };
  });
  const params = new URLSearchParams();
  if (range.from) params.set('from', range.from);
  if (range.to) params.set('to', range.to);
  const { result, reset, pages } = useList<Booking>('/bookings' + (calendar ? '/calendar' : '') + '?' + params);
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
    <PageHeader title={calendar ? 'Kalender booking' : 'Booking'} subtitle="Periode sewa, unit, dan status reservasi."
      actions={can('booking.create') && <Link href="/booking/baru" className="btn p"><Plus size={16} />Booking baru</Link>} />
    {calendar && <Card title="Periode tampilan" actions={<CalendarDays size={20} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Dari<input type="date" value={range.from} onChange={(event) => { reset(); setRange({ ...range, from: event.target.value }); }} /></label>
        <label>Sampai (eksklusif)<input type="date" value={range.to} onChange={(event) => { reset(); setRange({ ...range, to: event.target.value }); }} /></label>
      </div>
    </Card>}
    <div className="mt-4"><Card>
      <QueryState pending={result.isPending} error={result.error}>
        {calendar && range.from && range.to && <BookingCalendar rows={result.data?.data ?? []} from={range.from} to={range.to} />}
        <DataTable rows={result.data?.data ?? []} columns={[
          { label: 'Kode', render: (row) => <Link href={`/booking/${row.id}`} className="whitespace-nowrap font-bold underline-offset-2 hover:underline">{row.code}</Link> },
          { label: 'Unit dan penyewa', render: (row) => <div className="booking-guest"><b>{row.guest.fullName}</b><small>Unit {row.unit.number}</small></div> },
          { label: 'Periode', render: (row) => <>{fd(row.startDate)} – {fd(row.endDate)}</> },
          { label: 'Total', render: (row) => <span className="whitespace-nowrap tabular-nums">{rupiah(row.total)}</span> },
          { label: 'Status', render: (row) => <Chip color="--pri">{BOOKING_STATUS[row.status] ?? row.status}</Chip> },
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
  const router = useRouter();
  const units = useResource<Unit[]>('/units');
  const [guestSearch, setGuestSearch] = useState('');
  const guests = useResource<Guest[]>('/guests?pageSize=100&q=' + encodeURIComponent(guestSearch));
  const [rentType, setRentType] = useState('DAILY');
  const [estimate, setEstimate] = useState<{ input: Record<string, unknown>; data: Quote }>();
  const pricing = useWrite(async (input: Record<string, unknown>) => ({ input, data: (await post<Quote>('/bookings/quote', input)).data }), setEstimate);
  const save = useWrite((input: Record<string, unknown>) => post<Booking>('/bookings', input), () => router.replace('/booking'));
  const [guestId, setGuestId] = useState('');
  const [occupants, setOccupants] = useState(1);
  const [notes, setNotes] = useState('');
  const invalidate = () => setEstimate(undefined);

  function quote(form: FormData) {
    setEstimate(undefined);
    pricing.mutate({
      unitId: Text(form, 'unitId'), rentType, startDate: Text(form, 'startDate'),
      ...(rentType === 'CUSTOM' ? { endDate: Text(form, 'endDate') } : { quantity: NumberField(form, 'quantity') }),
      discount: NumberField(form, 'discount'), additionalCharges: NumberField(form, 'additionalCharges'),
    });
  }

  return <>
    <PageHeader title="Booking baru" subtitle="Pilih unit dan periode, periksa tarif, lalu kaitkan penyewa." actions={<Link href="/booking" className="btn">Kembali</Link>} />
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card title="Unit dan periode">
          <QueryState pending={units.isPending} error={units.error}>
            <div onChange={invalidate}><Form onSubmit={quote} action="Cek ketersediaan dan tarif" error={pricing.error} pending={pricing.isPending}>
              <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units.data?.filter((unit) => unit.status !== 'INACTIVE').map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
              <label>Jenis sewa<select value={rentType} onChange={(event) => setRentType(event.target.value)}><option value="DAILY">Harian</option><option value="WEEKLY">Mingguan</option><option value="MONTHLY">Bulanan</option><option value="CUSTOM">Periode khusus</option></select></label>
              <label>Mulai<input name="startDate" type="date" required /></label>
              {rentType === 'CUSTOM' ? <label>Selesai<input name="endDate" type="date" required /></label> : <label>Durasi<input name="quantity" type="number" min={1} max={365} defaultValue={1} required /></label>}
              <label>Diskon (Rp)<input name="discount" type="number" min={0} defaultValue={0} /></label>
              <label>Biaya tambahan (Rp)<input name="additionalCharges" type="number" min={0} defaultValue={0} /></label>
            </Form></div>
          </QueryState>
        </Card>
        <Card title="Penyewa" actions={<Link href="/penyewa" className="btn s">Data penyewa</Link>}>
          <div className="grid gap-3 md:grid-cols-2">
            <label>Cari penyewa<input value={guestSearch} onChange={(event) => { setGuestId(''); setGuestSearch(event.target.value); }} /></label>
            <label>Pilih penyewa<select value={guestId} onChange={(event) => setGuestId(event.target.value)}><option value="">Pilih</option>{guests.data?.filter((guest) => guest.status !== 'BLACKLISTED').map((guest) => <option key={guest.id} value={guest.id}>{guest.fullName} · {guest.phone}</option>)}</select></label>
            <label>Jumlah penghuni<input type="number" min={1} max={100} value={occupants} onChange={(event) => setOccupants(event.target.valueAsNumber)} /></label>
            <label>Catatan<textarea maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          </div>
          {guests.error && <ErrorState error={guests.error} retry={() => void guests.refetch()} />}
        </Card>
      </div>
      <div className="self-start lg:sticky lg:top-0">
        <Card title="Ringkasan">
          {estimate ? <div className="space-y-3">
            <p>{estimate.data.nights} malam · Check-out {fd(estimate.data.endDate)}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-2">
              {estimate.data.breakdown?.map((row, i) => <div className="contents" key={i}>
                <dt>{row.name} ({row.percent > 0 ? '+' : ''}{row.percent}%)</dt><dd>{row.nights} × {rupiah(row.rate)}</dd>
              </div>)}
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
            {!estimate.data.available && <p role="alert">{estimate.data.reason}</p>}
            {estimate.data.approvalRequired && <p>Diskon membutuhkan persetujuan.</p>}
            {save.error && <ErrorState error={save.error} />}
            <div className="flex flex-wrap gap-2">
              <button className="btn p" disabled={save.isPending || !estimate.data.available || !guestId || !(occupants > 0)} onClick={() => save.mutate({ ...estimate.input, expectedTotal: estimate.data.total, guestId, occupantsCount: occupants, notes })}>Buat booking</button>
              <button className="btn" disabled={save.isPending || !guestId || !(occupants > 0)} onClick={() => save.mutate({ ...estimate.input, expectedTotal: estimate.data.total, guestId, occupantsCount: occupants, notes, draft: true })}>Simpan draft</button>
            </div>
          </div> : <p className="text-muted">Tarif muncul setelah periode diperiksa.</p>}
        </Card>
      </div>
    </div>
  </>;
}
