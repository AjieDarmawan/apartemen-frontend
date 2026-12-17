'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { PhoneLink } from '@/components/PhoneLink';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { get, patch, post, api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { shiftDate, todayIn } from '@/lib/period';
import { fd, rp } from '@/lib/format';
import type { Company, Unit } from '@/features/bookings/types';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { usePropertyPicker } from '@/features/building/usePropertyPicker';
import { SlipFooter } from '@/features/print/documents';
import { usePrint } from '@/features/print/usePrint';
import { CodeInput, qrDataUrl } from '@/features/security/QrCode';
import { when } from '@/features/security/labels';

const VEHICLE_TYPES: Record<string, string> = { CAR: 'Mobil', MOTORCYCLE: 'Motor' };
type Area = { id: string; propertyId: string; name: string; vehicleType: string; capacity: number; isActive: boolean; inside: number; members: number };
type Rate = { id: string; vehicleType: string; graceMinutes: number; firstHour: number; nextHour: number; dailyMax: number; lostTicketFee: number; monthlyFee: number };
type Ticket = {
  id: string; code: string; plateNo: string; vehicleType: string; areaName: string | null; member: boolean; ownerName?: string | null; unitNumber?: string | null;
  status: string; enteredAt: string; exitedAt: string | null; enteredByName: string | null; exitedByName: string | null; lostTicket: boolean; fee: number;
  paymentMethod: string | null; receiptNumber: string | null; notes: string | null;
};
type LookupTicket = Ticket & { quote: { minutes: number; fee: number; member: boolean } };
type Vehicle = {
  id: string; unitId: string; unitNumber: string | null; ownerName: string; phone: string | null; plateNo: string; vehicleType: string; brand: string | null; color: string | null;
  stickerNo: string | null; isActive: boolean; subscription: { id: string; code: string; paidUntil: string; valid: boolean } | null;
};
type Subscription = {
  id: string; code: string; areaName: string | null; slotLabel: string | null; startDate: string; paidUntil: string; monthlyFee: number; status: string; valid: boolean; endReason: string | null;
  unitNumber: string | null; vehicle: { plateNo: string; vehicleType: string; ownerName: string };
  payments: { id: string; months: number; periodFrom: string; periodTo: string; amount: number; method: string; receiptNumber: string; paidAt: string }[];
};

const TABS = [['', 'Gerbang parkir', 'parking.operate'], ['kendaraan', 'Kendaraan penghuni', ''], ['langganan', 'Langganan bulanan', 'parking.member'], ['area', 'Area & tarif', '']] as const;
const duration = (minutes: number) => minutes < 60 ? `${minutes} menit` : `${Math.floor(minutes / 1440) ? `${Math.floor(minutes / 1440)} hari ` : ''}${Math.floor((minutes % 1440) / 60)} jam ${minutes % 60} menit`;
const MethodSelect = ({ name = 'method' }: { name?: string }) => <label>Metode bayar<select name={name} required defaultValue="CASH">{Object.entries(PAYMENT_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>;

/** Parkir: gerbang (?tab=), kendaraan penghuni (?tab=kendaraan), langganan (?tab=langganan), area & tarif (?tab=area). */
export function ParkingPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : tabs[0]?.[0] ?? '';
  return <>
    <PageHeader title={pageTitle('/parkir', tab)} subtitle="Tiket parkir masuk-keluar, kendaraan penghuni, langganan bulanan, serta area dan tarif." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan parkir">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/parkir?tab=${value}` : '/parkir', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'kendaraan' ? <VehiclesTab /> : tab === 'langganan' ? <SubscriptionsTab /> : tab === 'area' ? <AreasTab /> : <GateTab />}
  </>;
}

// ───────────────────────── Gerbang ─────────────────────────

function TicketDocument({ ticket, company, qr }: { ticket: Ticket; company: string; qr: string }) {
  return <article className="doc thermal">
    <p className="center"><b>{company}</b></p>
    <p className="center">TIKET PARKIR</p>
    <hr />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <div className="center"><img src={qr} width={140} height={140} alt="" /></div>
    <p className="center" style={{ fontSize: '12pt' }}><b>{ticket.code}</b></p>
    <hr />
    <div className="row"><span>Plat</span><span>{ticket.plateNo}</span></div>
    <div className="row"><span>Jenis</span><span>{VEHICLE_TYPES[ticket.vehicleType]}</span></div>
    {ticket.areaName && <div className="row"><span>Area</span><span>{ticket.areaName}</span></div>}
    <div className="row"><span>Masuk</span><span>{when(ticket.enteredAt)}</span></div>
    {ticket.member && <p className="center">MEMBER: langganan berlaku</p>}
    <hr />
    <p className="center">Simpan tiket ini. Tiket hilang dikenakan denda.</p>
  </article>;
}

function ExitReceipt({ ticket, company, footer }: { ticket: Ticket; company: string; footer?: string }) {
  return <article className="doc thermal">
    <p className="center"><b>{company}</b></p>
    <p className="center">STRUK PARKIR</p>
    <hr />
    <div className="row"><span>Kwitansi</span><span>{ticket.receiptNumber}</span></div>
    <div className="row"><span>Tiket</span><span>{ticket.code}</span></div>
    <div className="row"><span>Plat</span><span>{ticket.plateNo}</span></div>
    <div className="row"><span>Masuk</span><span>{when(ticket.enteredAt)}</span></div>
    <div className="row"><span>Keluar</span><span>{ticket.exitedAt && when(ticket.exitedAt)}</span></div>
    {ticket.lostTicket && <div className="row"><span>Tiket hilang</span><span>Ya</span></div>}
    <hr />
    <div className="row"><b>Total</b><b>{rp(ticket.fee)}</b></div>
    <div className="row"><span>Bayar</span><span>{PAYMENT_METHODS[ticket.paymentMethod ?? ''] ?? '-'}</span></div>
    <hr />
    <SlipFooter text={footer} />
  </article>;
}

function GateTab() {
  const toast = useToast();
  const { user } = useAuth();
  const picker = usePropertyPicker();
  const areas = useResource<Area[]>(`/parking/areas?propertyId=${picker.propertyId}`, !!picker.propertyId);
  const filters = useFilters({ status: 'INSIDE' });
  const list = useList<Ticket>(`/parking/tickets?${filters.params}`);
  const inside = (list.result.data?.meta?.inside ?? {}) as Record<string, number>;
  const [type, setType] = useState('CAR');
  const [formKey, setFormKey] = useState(0);
  const [exit, setExit] = useState<LookupTicket>();
  const [lostTicket, setLostTicket] = useState(false);
  const [lookupError, setLookupError] = useState<unknown>();
  const { print, printing, portal } = usePrint();
  const company = user?.company?.name ?? '';
  const profile = useResource<Company>('/company/profile');

  const printTicket = async (ticket: Ticket) => print(<TicketDocument ticket={ticket} company={company} qr={await qrDataUrl(ticket.code, 140)} />, 'THERMAL', `Tiket parkir ${ticket.code}`);
  const enter = useWrite((form: FormData) => post<Ticket>('/parking/tickets', {
    propertyId: picker.propertyId, plateNo: Text(form, 'plateNo'), vehicleType: type, areaId: Text(form, 'areaId') || undefined, notes: Text(form, 'notes') || undefined,
  }), ({ data }) => {
    toast(data.member ? `${data.plateNo} masuk (member${data.ownerName ? ` · ${data.ownerName}` : ''})` : `${data.plateNo} masuk · tiket ${data.code}`);
    setFormKey((key) => key + 1);
    if (!data.member) void printTicket(data);
  });

  async function lookup(key: string, lost = lostTicket) {
    setLookupError(undefined);
    try {
      const { data } = await get<LookupTicket>(`/parking/tickets/lookup/${encodeURIComponent(key)}${lost ? '?lost=1' : ''}`);
      setExit(data); setLostTicket(lost); leave.reset();
    } catch (error) { setLookupError(error); }
  }
  const leave = useWrite((form: FormData) => post<Ticket>(`/parking/tickets/${exit!.id}/exit`, {
    lostTicket, method: exit!.quote.fee > 0 ? Text(form, 'method') : undefined, expectedFee: exit!.quote.fee,
  }), ({ data }) => {
    toast(data.fee ? `${data.plateNo} keluar · ${rp(data.fee)}` : `${data.plateNo} keluar`);
    setExit(undefined);
    if (data.fee > 0) print(<ExitReceipt ticket={data} company={company} footer={profile.data?.receiptFooter} />, 'THERMAL', `Struk parkir ${data.code}`);
  });

  const typeAreas = (areas.data ?? []).filter((area) => area.vehicleType === type);
  return <div className="space-y-4">
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Kendaraan masuk" actions={picker.properties.data && picker.properties.data.length > 1 ? picker.select : undefined}>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {Object.entries(VEHICLE_TYPES).map(([value, label]) => <button key={value} type="button" className={`btn justify-center py-3${type === value ? ' p' : ''}`} aria-pressed={type === value} onClick={() => setType(value)}>{label}</button>)}
        </div>
        <Form key={formKey} onSubmit={(form) => enter.mutate(form)} pending={enter.isPending} error={enter.error} action="Catat masuk & cetak tiket" disabled={!picker.propertyId}>
          <label>Plat nomor<input name="plateNo" required minLength={3} maxLength={15} placeholder="B 1234 XYZ" autoCapitalize="characters" autoComplete="off" style={{ textTransform: 'uppercase' }} /></label>
          <label>Area<select name="areaId"><option value="">Otomatis / tidak ditentukan</option>{typeAreas.map((area) => <option key={area.id} value={area.id} disabled={area.inside >= area.capacity}>{area.name} ({area.inside}/{area.capacity})</option>)}</select></label>
          <label className="md:col-span-2">Catatan<input name="notes" maxLength={300} placeholder="Tujuan unit, keperluan" /></label>
        </Form>
        <p className="note mt-3">Kendaraan penghuni yang langganannya masih berlaku otomatis tercatat sebagai member (gratis, tanpa tiket).</p>
      </Card>
      <Card title="Kendaraan keluar">
        <CodeInput label="Kode tiket atau plat nomor" placeholder="Pindai QR tiket, atau ketik PKR-… / plat" onCode={(code) => void lookup(code, false)} />
        {Boolean(lookupError) && <ErrorState error={lookupError} />}
        <p className="note mt-3">Tiket hilang? Ketik platnya, lalu centang Tiket hilang: denda dihitung otomatis.</p>
      </Card>
    </div>
    <Card title="Kendaraan parkir" subtitle={`Di dalam: ${inside.CAR ?? 0} mobil · ${inside.MOTORCYCLE ?? 0} motor`}>
      <ListFilters filters={filters} search="Kode tiket atau plat" status={{ INSIDE: 'Di dalam', EXITED: 'Sudah keluar' }} statusAll="Semua" periodLabel="Tanggal masuk" />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada kendaraan" columns={[
          { label: 'Tiket', render: (row) => <><b>{row.code}</b>{row.member && <> <Chip color="--blu">Member</Chip></>}<p className="text-xs text-muted">{row.areaName ?? '—'}</p></> },
          { label: 'Kendaraan', render: (row) => <><b>{row.plateNo}</b><p className="text-xs text-muted">{VEHICLE_TYPES[row.vehicleType]}{row.notes && ` · ${row.notes}`}</p></> },
          { label: 'Masuk', render: (row) => <>{when(row.enteredAt)}<p className="text-xs text-muted">{row.enteredByName}</p></> },
          { label: 'Keluar', render: (row) => row.exitedAt ? <>{when(row.exitedAt)}<p className="text-xs text-muted">{row.exitedByName}</p></> : '—' },
          { label: 'Biaya', render: (row) => row.status === 'EXITED' ? <>{row.fee ? rp(row.fee) : 'Gratis'}{row.lostTicket && <p className="text-xs text-danger">Tiket hilang</p>}</> : '—' },
          { label: 'Aksi', render: (row) => row.status === 'INSIDE' && <div className="flex flex-wrap gap-2">
            <button className="btn s p" onClick={() => void lookup(row.code, false)}>Keluar</button>
            {!row.member && <button className="btn s" disabled={printing} onClick={() => void printTicket(row)}>Cetak tiket</button>}
          </div> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={!!exit} title={exit && `Keluar · ${exit.plateNo}`} onClose={() => { if (!leave.isPending) setExit(undefined); }}>
      {exit && <Form onSubmit={(form) => leave.mutate(form)} pending={leave.isPending} error={leave.error} action={exit.quote.fee ? `Terima ${rp(exit.quote.fee)} & catat keluar` : 'Catat keluar'}>
        <dl className="grid gap-2 text-sm md:col-span-2 md:grid-cols-2">
          <div><dt className="text-muted">Tiket</dt><dd>{exit.code}{exit.member && ' · member'}</dd></div>
          <div><dt className="text-muted">Masuk</dt><dd>{when(exit.enteredAt)}</dd></div>
          <div><dt className="text-muted">Lama parkir</dt><dd>{duration(exit.quote.minutes)}</dd></div>
          {exit.ownerName && <div><dt className="text-muted">Pemilik</dt><dd>{exit.ownerName}{exit.unitNumber && ` · unit ${exit.unitNumber}`}</dd></div>}
          <div className="md:col-span-2"><dt className="text-muted">Biaya</dt><dd className="text-2xl font-bold">{exit.quote.fee ? rp(exit.quote.fee) : 'Gratis'}</dd></div>
        </dl>
        {!exit.member && <label className="flex items-center md:col-span-2"><input type="checkbox" checked={lostTicket} onChange={(event) => void lookup(exit.code, event.target.checked)} />Tiket hilang (kenakan denda)</label>}
        {exit.quote.fee > 0 && <MethodSelect />}
      </Form>}
    </Modal>
    {portal}
  </div>;
}

// ───────────────────────── Kendaraan penghuni ─────────────────────────

function VehiclesTab() {
  const toast = useToast();
  const { can } = useAuth();
  const manage = can('parking.member');
  const units = useResource<Unit[]>('/units', manage);
  const filters = useFilters({ status: 'ACTIVE' });
  const list = useList<Vehicle>(`/parking/vehicles?${filters.params}`);
  const [creating, setCreating] = useState(false);
  const [subscribing, setSubscribing] = useState<Vehicle>();
  const save = useWrite((form: FormData) => post<Vehicle>('/parking/vehicles', {
    unitId: Text(form, 'unitId'), ownerName: Text(form, 'ownerName') || undefined, phone: Text(form, 'phone') || undefined, plateNo: Text(form, 'plateNo'),
    vehicleType: Text(form, 'vehicleType'), brand: Text(form, 'brand') || undefined, color: Text(form, 'color') || undefined, stickerNo: Text(form, 'stickerNo') || undefined,
  }), ({ data }) => { toast(`${data.plateNo} terdaftar`); setCreating(false); });
  const toggle = useWrite((row: Vehicle) => patch(`/parking/vehicles/${row.id}`, { isActive: !row.isActive }));

  return <div className="space-y-4">
    <Modal side open={creating} title="Daftarkan kendaraan penghuni" onClose={() => { if (!save.isPending) setCreating(false); }}>
      <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action="Simpan kendaraan">
        <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
        <label>Nama pemilik<input name="ownerName" maxLength={120} placeholder="Kosongkan bila penghuni unit" /></label>
        <label>Plat nomor<input name="plateNo" required minLength={3} maxLength={15} placeholder="B 1234 XYZ" style={{ textTransform: 'uppercase' }} /></label>
        <label>Jenis<select name="vehicleType" required>{Object.entries(VEHICLE_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Merek / tipe<input name="brand" maxLength={60} placeholder="Toyota Avanza" /></label>
        <label>Warna<input name="color" maxLength={30} /></label>
        <label>No. stiker<input name="stickerNo" maxLength={30} placeholder="STK-0001" /></label>
        <label>No. HP<input name="phone" type="tel" maxLength={30} /></label>
      </Form>
    </Modal>
    <Card title="Kendaraan penghuni" actions={manage && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Daftarkan kendaraan</button>}>
      <ListFilters filters={filters} search="Plat, nama, atau stiker" status={{ ACTIVE: 'Aktif', INACTIVE: 'Nonaktif' }} kind={{ label: 'Jenis', options: VEHICLE_TYPES }} period={false} />
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada kendaraan" columns={[
          { label: 'Plat', render: (row) => <><b>{row.plateNo}</b><p className="text-xs text-muted">{VEHICLE_TYPES[row.vehicleType]}{row.brand && ` · ${row.brand}`}{row.color && ` · ${row.color}`}</p></> },
          { label: 'Pemilik', render: (row) => <>{row.ownerName}<p className="text-xs text-muted">Unit {row.unitNumber}{row.phone && <> · <PhoneLink phone={row.phone} /></>}</p></> },
          { label: 'Stiker', render: (row) => row.stickerNo ?? '—' },
          { label: 'Langganan', render: (row) => row.subscription
            ? <><Chip color={row.subscription.valid ? '--grn' : '--red'}>{row.subscription.valid ? 'Berlaku' : 'Lewat jatuh tempo'}</Chip><p className="text-xs text-muted">s.d. {fd(row.subscription.paidUntil, true)}</p></>
            : <Chip color="--gry">Tidak ada</Chip> },
          { label: 'Aksi', render: (row) => manage && <div className="flex flex-wrap gap-2">
            {row.isActive && !row.subscription && <button className="btn s p" onClick={() => setSubscribing(row)}>Langganan</button>}
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={!!subscribing} title={subscribing && `Langganan parkir · ${subscribing.plateNo}`} onClose={() => setSubscribing(undefined)}>
      {subscribing && <SubscribeForm vehicle={subscribing} onDone={() => setSubscribing(undefined)} />}
    </Modal>
  </div>;
}

function SubscribeForm({ vehicle, onDone }: { vehicle: Vehicle; onDone: () => void }) {
  const toast = useToast();
  const picker = usePropertyPicker();
  const areas = useResource<Area[]>(`/parking/areas?propertyId=${picker.propertyId}`, !!picker.propertyId);
  const rates = useResource<Rate[]>(`/parking/rates?propertyId=${picker.propertyId}`, !!picker.propertyId);
  const [months, setMonths] = useState(1);
  const monthly = rates.data?.find((rate) => rate.vehicleType === vehicle.vehicleType)?.monthlyFee;
  const save = useWrite((form: FormData) => post<{ code: string; paidUntil: string }>('/parking/subscriptions', {
    vehicleId: vehicle.id, areaId: Text(form, 'areaId'), slotLabel: Text(form, 'slotLabel') || undefined, startDate: Text(form, 'startDate') || undefined,
    months, method: Text(form, 'method'), reference: Text(form, 'reference') || undefined,
  }), ({ data }) => { toast(`Langganan ${data.code} aktif s.d. ${fd(data.paidUntil, true)}`); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? rates.error} action={monthly !== undefined ? `Bayar ${rp(monthly * months)} & aktifkan` : 'Aktifkan'}>
    {picker.properties.data && picker.properties.data.length > 1 && picker.select}
    <label>Area<select name="areaId" required><option value="">Pilih area</option>{areas.data?.filter((area) => area.vehicleType === vehicle.vehicleType).map((area) => <option key={area.id} value={area.id} disabled={area.members >= area.capacity}>{area.name} ({area.members}/{area.capacity} langganan)</option>)}</select></label>
    <label>Slot (opsional)<input name="slotLabel" maxLength={30} placeholder="B1-07" /></label>
    <label>Mulai<input name="startDate" type="date" /></label>
    <label>Lama<select value={months} onChange={(event) => setMonths(Number(event.target.value))}>{[1, 3, 6, 12].map((value) => <option key={value} value={value}>{value} bulan</option>)}</select></label>
    <MethodSelect />
    <label>Referensi<input name="reference" maxLength={120} placeholder="No. transfer (opsional)" /></label>
    {monthly === undefined && rates.isSuccess && <p className="text-sm text-danger md:col-span-2">Tarif {VEHICLE_TYPES[vehicle.vehicleType]} belum diatur di tab Area & tarif.</p>}
  </Form>;
}

// ───────────────────────── Langganan ─────────────────────────

function SubscriptionsTab() {
  const toast = useToast();
  const { user } = useAuth();
  const soon = shiftDate(todayIn(user?.company?.timezone), 7);
  const filters = useFilters({ status: 'ACTIVE' });
  const list = useList<Subscription>(`/parking/subscriptions?${filters.params}`);
  const [task, setTask] = useState<{ row: Subscription; action: 'pay' | 'end' }>();
  const act = useWrite((form: FormData) => task!.action === 'pay'
    ? post<{ paidUntil: string }>(`/parking/subscriptions/${task!.row.id}/pay`, { months: NumberField(form, 'months'), method: Text(form, 'method'), reference: Text(form, 'reference') || undefined })
    : post<{ paidUntil: string }>(`/parking/subscriptions/${task!.row.id}/end`, { reason: Text(form, 'reason') }),
  ({ data }) => { toast(task?.action === 'pay' ? `Diperpanjang s.d. ${fd(data.paidUntil, true)}` : 'Langganan diakhiri'); setTask(undefined); });
  return <>
    <Card title="Langganan parkir bulanan" subtitle="Daftarkan langganan dari tab Kendaraan penghuni.">
      <ListFilters filters={filters} search="Kode, plat, nama, atau slot" status={{ ACTIVE: 'Aktif', DUE: 'Jatuh tempo ≤ 7 hari', ENDED: 'Berakhir' }} period={false} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada langganan" columns={[
          { label: 'Langganan', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{row.areaName}{row.slotLabel && ` · slot ${row.slotLabel}`}</p></> },
          { label: 'Kendaraan', render: (row) => <><b>{row.vehicle.plateNo}</b><p className="text-xs text-muted">{row.vehicle.ownerName} · unit {row.unitNumber}</p></> },
          { label: 'Tarif', render: (row) => `${rp(row.monthlyFee)}/bln` },
          { label: 'Lunas s.d.', render: (row) => <>{fd(row.paidUntil, true)}{row.status === 'ACTIVE' && <p><Chip color={!row.valid ? '--red' : row.paidUntil <= soon ? '--amb' : '--grn'}>{!row.valid ? 'Lewat jatuh tempo' : row.paidUntil <= soon ? 'Hampir habis' : 'Berlaku'}</Chip></p>}</> },
          { label: 'Pembayaran terakhir', render: (row) => row.payments[0] ? <>{rp(row.payments[0].amount)} · {row.payments[0].months} bln<p className="text-xs text-muted">{row.payments[0].receiptNumber}</p></> : '—' },
          { label: 'Aksi', render: (row) => row.status === 'ACTIVE' ? <div className="flex flex-wrap gap-2">
            <button className="btn s p" onClick={() => { act.reset(); setTask({ row, action: 'pay' }); }}>Perpanjang</button>
            <button className="btn s" onClick={() => { act.reset(); setTask({ row, action: 'end' }); }}>Akhiri</button>
          </div> : <span className="text-xs text-muted">{row.endReason}</span> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={!!task} title={task && `${task.action === 'pay' ? 'Perpanjang' : 'Akhiri'} ${task.row.code}`} onClose={() => { if (!act.isPending) setTask(undefined); }}>
      {task && <Form onSubmit={(form) => act.mutate(form)} pending={act.isPending} error={act.error} action={task.action === 'pay' ? 'Terima pembayaran' : 'Akhiri langganan'}>
        {task.action === 'pay' ? <>
          <label>Lama<select name="months">{[1, 3, 6, 12].map((value) => <option key={value} value={value}>{value} bulan · {rp(task.row.monthlyFee * value)}</option>)}</select></label>
          <MethodSelect />
          <label className="md:col-span-2">Referensi<input name="reference" maxLength={120} placeholder="No. transfer (opsional)" /></label>
          <p className="note md:col-span-2">Perpanjangan dihitung dari {task.row.valid ? fd(task.row.paidUntil, true) : 'hari ini'}.</p>
        </> : <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Pindah unit, jual kendaraan" /></label>}
      </Form>}
    </Modal>
  </>;
}

// ───────────────────────── Area & tarif ─────────────────────────

function AreasTab() {
  const toast = useToast();
  const { can } = useAuth();
  const manage = can('parking.manage');
  const picker = usePropertyPicker();
  const areas = useResource<Area[]>(`/parking/areas?all=1&propertyId=${picker.propertyId}`, !!picker.propertyId);
  const rates = useResource<Rate[]>(`/parking/rates?propertyId=${picker.propertyId}`, !!picker.propertyId);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string>();
  const saveArea = useWrite((form: FormData) => post<Area>('/parking/areas', { propertyId: picker.propertyId, name: Text(form, 'name'), vehicleType: Text(form, 'vehicleType'), capacity: NumberField(form, 'capacity') }),
    ({ data }) => { toast(`Area ${data.name} ditambahkan`); setCreating(false); });
  const toggle = useWrite((row: Area) => patch(`/parking/areas/${row.id}`, { isActive: !row.isActive }));
  const saveRate = useWrite((form: FormData) => api<Rate>('/parking/rates', { method: 'PUT', body: JSON.stringify({
    propertyId: picker.propertyId, vehicleType: editing, graceMinutes: NumberField(form, 'graceMinutes'), firstHour: NumberField(form, 'firstHour'), nextHour: NumberField(form, 'nextHour'),
    dailyMax: NumberField(form, 'dailyMax'), lostTicketFee: NumberField(form, 'lostTicketFee'), monthlyFee: NumberField(form, 'monthlyFee'),
  }) }), () => { toast('Tarif disimpan'); setEditing(undefined); });
  const rateOf = (type: string) => rates.data?.find((rate) => rate.vehicleType === type);
  const current = editing ? rateOf(editing) : undefined;

  return <div className="space-y-4">
    {picker.properties.data && picker.properties.data.length > 1 && <div>{picker.select}</div>}
    <Card title="Tarif parkir">
      <QueryState pending={rates.isPending && !!picker.propertyId} error={rates.error}>
        <DataTable rows={Object.keys(VEHICLE_TYPES).map((type) => ({ id: type, type, rate: rateOf(type) }))} columns={[
          { label: 'Jenis', render: (row) => <b>{VEHICLE_TYPES[row.type]}</b> },
          { label: 'Bebas', render: (row) => row.rate ? `${row.rate.graceMinutes} menit` : '—' },
          { label: 'Jam pertama', render: (row) => row.rate ? rp(row.rate.firstHour) : '—' },
          { label: 'Jam berikutnya', render: (row) => row.rate ? rp(row.rate.nextHour) : '—' },
          { label: 'Maks. harian', render: (row) => row.rate ? (row.rate.dailyMax ? rp(row.rate.dailyMax) : 'Tanpa batas') : '—' },
          { label: 'Tiket hilang', render: (row) => row.rate ? rp(row.rate.lostTicketFee) : '—' },
          { label: 'Langganan', render: (row) => row.rate ? `${rp(row.rate.monthlyFee)}/bln` : '—' },
          { label: 'Aksi', render: (row) => manage && <button className="btn s" onClick={() => { saveRate.reset(); setEditing(row.type); }}>{row.rate ? 'Ubah' : 'Atur'}</button> },
        ]} />
      </QueryState>
    </Card>
    <Modal side open={creating} title="Tambah area parkir" onClose={() => { if (!saveArea.isPending) setCreating(false); }}>
      <Form onSubmit={(form) => saveArea.mutate(form)} pending={saveArea.isPending} error={saveArea.error} action="Tambah area" disabled={!picker.propertyId}>
        <label>Nama area<input name="name" required minLength={2} maxLength={80} placeholder="Basement B1" /></label>
        <label>Untuk<select name="vehicleType" required>{Object.entries(VEHICLE_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Kapasitas<input name="capacity" type="number" required min={1} max={100000} /></label>
      </Form>
    </Modal>
    <Card title="Area parkir" actions={manage && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tambah area</button>}>
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={areas.isPending && !!picker.propertyId} error={areas.error}>
        <DataTable rows={areas.data ?? []} empty="Belum ada area parkir" columns={[
          { label: 'Area', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{VEHICLE_TYPES[row.vehicleType]}</p></> },
          { label: 'Terisi sekarang', render: (row) => <Chip color={row.inside >= row.capacity ? '--red' : row.inside >= row.capacity * 0.8 ? '--amb' : '--grn'}>{row.inside} / {row.capacity}</Chip> },
          { label: 'Langganan', render: (row) => `${row.members} kendaraan` },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => manage && <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button> },
        ]} />
      </QueryState>
    </Card>
    <Modal open={!!editing} title={editing && `Tarif parkir ${VEHICLE_TYPES[editing]}`} onClose={() => { if (!saveRate.isPending) setEditing(undefined); }}>
      {editing && <Form onSubmit={(form) => saveRate.mutate(form)} pending={saveRate.isPending} error={saveRate.error} action="Simpan tarif">
        <label>Masa bebas (menit)<input name="graceMinutes" type="number" min={0} max={120} required defaultValue={current?.graceMinutes ?? 10} /></label>
        <label>Jam pertama (Rp)<input name="firstHour" type="number" min={0} step={500} required defaultValue={current?.firstHour ?? (editing === 'CAR' ? 5000 : 2000)} /></label>
        <label>Tiap jam berikutnya (Rp)<input name="nextHour" type="number" min={0} step={500} required defaultValue={current?.nextHour ?? (editing === 'CAR' ? 3000 : 1000)} /></label>
        <label>Maksimal per 24 jam (Rp, 0 = tanpa batas)<input name="dailyMax" type="number" min={0} step={500} required defaultValue={current?.dailyMax ?? (editing === 'CAR' ? 30000 : 10000)} /></label>
        <label>Denda tiket hilang (Rp)<input name="lostTicketFee" type="number" min={0} step={500} required defaultValue={current?.lostTicketFee ?? (editing === 'CAR' ? 25000 : 10000)} /></label>
        <label>Langganan per bulan (Rp)<input name="monthlyFee" type="number" min={0} step={1000} required defaultValue={current?.monthlyFee ?? (editing === 'CAR' ? 250000 : 75000)} /></label>
      </Form>}
    </Modal>
  </div>;
}
