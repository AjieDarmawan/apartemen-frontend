'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Car, Home, KeyRound, Plus, UserRound, Users } from 'lucide-react';
import { PhoneLink } from '@/components/PhoneLink';
import { Card, Chip, ErrorState, Kpi, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';
import type { Unit } from '@/features/bookings/types';
import { AppAccess } from './AppAccess';
import { CARD_COLORS, CARD_HOLDERS, CARD_KINDS, CARD_STATUS, RELATIONS, RESIDENT_TYPES } from './labels';

interface Household {
  unitId: string; unitNumber: string; type: 'TENANT' | 'OWNER'; headName: string; phone: string | null; guestId: string | null; ownerId: string | null;
  bookingId: string | null; bookingCode: string | null; since: string; until: string | null; occupants: number;
  emergencyName: string | null; emergencyPhone: string | null; members: number; cards: number; vehicles: number; daysLeft: number | null;
}
interface Member { id: string; name: string; relation: string; phone: string | null; birthYear: number | null; idNumberLast4: string | null; movedIn: string; notes: string | null }
interface AccessCard {
  id: string; cardNo: string; kind: string; holderType: string; holderName: string; unitId: string | null; unitNumber?: string | null; memberId: string | null;
  accessAreas: string | null; validUntil: string | null; status: string; statusReason: string | null; statusAt: string | null; statusBy: string | null; issuedBy: string; issuedAt: string; issuedByName?: string | null;
}
interface Detail {
  unit: { id: string; number: string; type: string }; household: Household | null; contacts: { id: string; name: string; phone: string }[]; members: Member[]; cards: AccessCard[];
  vehicles: { id: string; plateNo: string; vehicleType: string; brand: string | null; color: string | null; ownerName: string; stickerNo: string | null }[];
  history: { kind: string; name: string; from: string; to: string | null; status: string; reference: string | null }[];
}

const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const TABS = [['', 'Penghuni saat ini', ''], ['kartu', 'Kartu akses', 'access.card.manage']] as const;

/** Menu Penghuni: siapa tinggal di unit mana (penyewa/pemilik), anggota hunian, dan kartu akses. */
export function ResidentsPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  return <>
    <PageHeader title={pageTitle('/penghuni', tab)} subtitle="Siapa yang tinggal di tiap unit, anggota keluarganya, kendaraan, dan kartu akses yang dipegang." />
    {tabs.length > 1 && <div className="tabs mb-4" role="tablist" aria-label="Tampilan penghuni">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/penghuni?tab=${value}` : '/penghuni', { scroll: false })}>{label}</button>)}
    </div>}
    {tab === 'kartu' ? <CardsTab /> : <HouseholdsTab />}
  </>;
}

// ───────────────────────── Hunian ─────────────────────────

function HouseholdsTab() {
  const { can } = useAuth();
  const toast = useToast();
  const filters = useFilters();
  const list = useList<Household>(`/residents?${filters.params}`);
  const summary = list.result.data?.meta?.summary as { households: number; tenants: number; owners: number } | undefined;
  const [openUnit, setOpenUnit] = useState<string>();
  const [ownerForm, setOwnerForm] = useState(false);
  const units = useResource<Unit[]>('/units', ownerForm);
  const resides = useWrite((form: FormData) => post(`/residents/${Text(form, 'unitId')}/owner-resides`, { resides: true }), () => { toast('Pemilik tercatat tinggal di unitnya'); setOwnerForm(false); });

  return <div className="space-y-4">
    {summary && <div className="kpis report-kpis">
      <Kpi label="Unit dihuni" value={summary.households} icon={Home} />
      <Kpi label="Dihuni penyewa" value={summary.tenants} icon={UserRound} color="--blu" />
      <Kpi label="Dihuni pemilik" value={summary.owners} icon={KeyRound} color="--vio" />
    </div>}
    <Card title="Daftar hunian" actions={can('resident.manage') && <button className="btn" onClick={() => { resides.reset(); setOwnerForm(true); }}><Plus size={17} aria-hidden />Catat pemilik tinggal</button>}>
      <ListFilters filters={filters} search="Unit, nama penghuni/anggota, atau telepon" status={RESIDENT_TYPES} period={false} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={(list.result.data?.data ?? []).map((row) => ({ ...row, id: row.unitId }))} empty="Belum ada unit yang dihuni" columns={[
          { label: 'Unit', render: (row) => <b>{row.unitNumber}</b> },
          { label: 'Kepala hunian', render: (row) => <><b>{row.headName}</b> <Chip color={row.type === 'TENANT' ? '--blu' : '--vio'}>{RESIDENT_TYPES[row.type]}</Chip>
            <p className="text-xs text-muted">{row.phone ?? '—'}{row.emergencyName && ` · Darurat: ${row.emergencyName} ${row.emergencyPhone ?? ''}`}</p></> },
          { label: 'Tinggal', render: (row) => <>{fd(row.since, true)}{row.until ? ` – ${fd(row.until, true)}` : ''}
            {row.daysLeft !== null && <p className="text-xs">{row.daysLeft < 0 ? <Chip color="--red">Lewat {-row.daysLeft} hari</Chip> : row.daysLeft === 0 ? <Chip color="--amb">Berakhir hari ini</Chip> : row.daysLeft <= 7 ? <Chip color="--amb">Sisa {row.daysLeft} hari</Chip> : <span className="text-muted">{row.bookingCode}</span>}</p>}</> },
          { label: 'Penghuni', render: (row) => <span className="flex gap-3 whitespace-nowrap text-sm"><span className="inline-flex items-center gap-1" title="Orang di unit (kepala + anggota)"><Users size={14} aria-hidden /> {row.members + 1}</span>
            <span className="inline-flex items-center gap-1" title="Kartu akses aktif"><KeyRound size={14} aria-hidden /> {row.cards}</span><span className="inline-flex items-center gap-1" title="Kendaraan"><Car size={14} aria-hidden /> {row.vehicles}</span></span> },
          { label: 'Aksi', render: (row) => <button className="btn s p" onClick={() => setOpenUnit(row.unitId)}>Detail</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    {openUnit && <HouseholdDialog unitId={openUnit} onClose={() => setOpenUnit(undefined)} />}
    <Modal side open={ownerForm} title="Catat pemilik tinggal" description="Untuk unit yang ditempati pemiliknya sendiri (tidak disewakan). Pemilik harus sudah tercatat di menu Pemilik unit." onClose={() => { if (!resides.isPending) setOwnerForm(false); }}>
      <Form onSubmit={(form) => resides.mutate(form)} pending={resides.isPending} error={resides.error ?? units.error} action="Simpan">
        <label className="full">Unit<select name="unitId" required><option value="">Pilih unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
      </Form>
    </Modal>
  </div>;
}

function HouseholdDialog({ unitId, onClose }: { unitId: string; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const detail = useResource<Detail>(`/residents/${unitId}`);
  const data = detail.data;
  const household = data?.household;
  const [mode, setMode] = useState<'' | 'member' | 'card'>('');
  const [cardFor, setCardFor] = useState<Member | null>(null);
  const addMember = useWrite((form: FormData) => post(`/residents/${unitId}/members`, {
    name: Text(form, 'name'), relation: Text(form, 'relation'), phone: Text(form, 'phone') || undefined,
    birthYear: Text(form, 'birthYear') ? Number(Text(form, 'birthYear')) : undefined, idNumber: Text(form, 'idNumber') || undefined,
  }), () => { toast('Anggota ditambahkan'); setMode(''); });
  const moveOut = useWrite((member: Member) => patch(`/household-members/${member.id}`, { movedOut: true }), () => toast('Anggota dicatat pindah'));
  const ownerLeaves = useWrite(() => post(`/residents/${unitId}/owner-resides`, { resides: false }), () => toast('Pemilik dicatat tidak tinggal lagi'));

  return <Modal wide open title={data ? `Unit ${data.unit.number} · ${data.unit.type}` : 'Penghuni'} onClose={onClose}>
    <QueryState pending={detail.isPending} error={detail.error}>
      {data && <div className="space-y-5">
        {household ? <div className="rcpt">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><b className="text-base">{household.headName}</b> <Chip color={household.type === 'TENANT' ? '--blu' : '--vio'}>{RESIDENT_TYPES[household.type]}</Chip></div>
            {household.guestId && can('guest.view') && can('booking.view') && <Link className="btn s" href={`/penyewa/${household.guestId}`}>Lihat perjalanan</Link>}
            {household.type === 'OWNER' && can('resident.manage') && <button className="btn s" disabled={ownerLeaves.isPending} onClick={() => ownerLeaves.mutate(undefined)}>Pemilik tidak tinggal lagi</button>}
          </div>
          <dl>
            <dt>Telepon</dt><dd><PhoneLink phone={household.phone} /></dd>
            <dt>Tinggal sejak</dt><dd>{fd(household.since, true)}{household.until && ` sampai ${fd(household.until, true)}`}{household.bookingCode && ` · ${household.bookingCode}`}</dd>
            {household.emergencyName && <><dt>Kontak darurat</dt><dd>{household.emergencyName} · {household.emergencyPhone}</dd></>}
          </dl>
        </div> : <p className="note">Unit ini sedang tidak dihuni.</p>}
        {Boolean(ownerLeaves.error ?? moveOut.error) && <ErrorState error={ownerLeaves.error ?? moveOut.error} />}

        {household && <section>
          <div className="mb-2 flex items-center justify-between gap-2"><h3>Anggota hunian ({data.members.length})</h3>
            {can('resident.manage') && mode !== 'member' && <button className="btn s" onClick={() => { addMember.reset(); setMode('member'); }}><Plus size={15} aria-hidden />Tambah anggota</button>}</div>
          {mode === 'member' && <div className="rcpt mb-3"><Form onSubmit={(form) => addMember.mutate(form)} pending={addMember.isPending} error={addMember.error} action="Simpan anggota">
            <label>Nama<input name="name" required minLength={2} maxLength={120} /></label>
            <label>Hubungan<select name="relation" required>{Object.entries(RELATIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>No. HP<input name="phone" type="tel" maxLength={30} /></label>
            <label>Tahun lahir<input name="birthYear" type="number" min={1900} max={2100} /></label>
            <label>No. identitas<input name="idNumber" minLength={4} maxLength={40} placeholder="Hanya 4 digit terakhir yang disimpan" /></label>
          </Form></div>}
          <DataTable rows={data.members} empty="Belum ada anggota tercatat" columns={[
            { label: 'Nama', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{RELATIONS[row.relation]}{row.birthYear ? ` · lahir ${row.birthYear}` : ''}{row.idNumberLast4 ? ` · ID ••${row.idNumberLast4}` : ''}</p></> },
            { label: 'Kontak', render: (row) => <PhoneLink phone={row.phone} /> },
            { label: 'Sejak', render: (row) => fd(row.movedIn, true) },
            { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
              {can('access.card.manage') && <button className="btn s" onClick={() => { setCardFor(row); setMode('card'); }}>Beri kartu</button>}
              {can('resident.manage') && <button className="btn s d" disabled={moveOut.isPending} onClick={() => { if (confirm(`Catat ${row.name} sudah pindah? Kartu aksesnya ikut diblokir.`)) moveOut.mutate(row); }}>Pindah</button>}
            </div> },
          ]} />
        </section>}

        {household && can('resident.manage') && <AppAccess key={household.guestId ?? household.ownerId} name={household.headName} phone={household.phone} unit={data.unit.number}
          person={household.guestId ? { guestId: household.guestId } : { ownerId: household.ownerId! }} />}

        {data.contacts.length > 0 && <section>
          <h3 className="mb-2">Kontak darurat dari aplikasi</h3>
          <DataTable rows={data.contacts} columns={[{ label: 'Nama', render: (row) => <b>{row.name}</b> }, { label: 'Telepon', render: (row) => <PhoneLink phone={row.phone} /> }]} />
        </section>}

        <section>
          <div className="mb-2 flex items-center justify-between gap-2"><h3>Kartu akses</h3>
            {household && can('access.card.manage') && mode !== 'card' && <button className="btn s" onClick={() => { setCardFor(null); setMode('card'); }}><Plus size={15} aria-hidden />Terbitkan kartu</button>}</div>
          {mode === 'card' && household && <div className="rcpt mb-3"><IssueCardForm unitId={unitId} household={household} member={cardFor} onDone={() => setMode('')} /></div>}
          <CardTable rows={data.cards} />
        </section>

        <section>
          <h3 className="mb-2">Kendaraan</h3>
          <DataTable rows={data.vehicles} empty="Belum ada kendaraan terdaftar (menu Parkir › Kendaraan penghuni)" columns={[
            { label: 'Plat', render: (row) => <b>{row.plateNo}</b> }, { label: 'Kendaraan', render: (row) => [row.brand, row.color].filter(Boolean).join(' · ') || '—' },
            { label: 'Pemilik', render: (row) => row.ownerName }, { label: 'Stiker', render: (row) => row.stickerNo ?? '—' },
          ]} />
        </section>

        <section>
          <h3 className="mb-2">Riwayat unit</h3>
          <DataTable rows={data.history.map((row, index) => ({ ...row, id: String(index) }))} empty="Belum ada riwayat" columns={[
            { label: 'Periode', render: (row) => `${fd(row.from, true)} – ${row.to ? fd(row.to, true) : 'sekarang'}` },
            { label: 'Nama', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{row.kind === 'TENANT' ? `Penyewa · ${row.reference}` : row.status === 'RESIDES' ? 'Pemilik, tinggal di unit' : 'Pemilik'}</p></> },
            { label: 'Status', render: (row) => row.kind === 'TENANT' ? <Chip color={row.status === 'CHECKED_IN' ? '--grn' : '--gry'}>{row.status === 'CHECKED_IN' ? 'Menghuni' : 'Sudah keluar'}</Chip> : <Chip color={row.to ? '--gry' : '--vio'}>{row.to ? 'Selesai' : 'Pemilik saat ini'}</Chip> },
          ]} />
        </section>
      </div>}
    </QueryState>
  </Modal>;
}

function IssueCardForm({ unitId, household, member, onDone }: { unitId?: string; household?: Household; member?: Member | null; onDone: () => void }) {
  const toast = useToast();
  const units = useResource<Unit[]>('/units', !unitId);
  const [holder, setHolder] = useState(member ? 'MEMBER' : household?.type ?? 'STAFF');
  const issue = useWrite((form: FormData) => post<AccessCard>('/access-cards', {
    cardNo: Text(form, 'cardNo'), kind: Text(form, 'kind'), holderType: holder, unitId: unitId ?? (Text(form, 'unitId') || undefined),
    holderName: Text(form, 'holderName') || undefined, memberId: member?.id, accessAreas: Text(form, 'accessAreas') || undefined, validUntil: Text(form, 'validUntil') || undefined,
  }), ({ data }) => { toast(`Kartu ${data.cardNo} diterbitkan untuk ${data.holderName}`); onDone(); });
  const fixedHolder = !!household;
  return <Form onSubmit={(form) => issue.mutate(form)} pending={issue.isPending} error={issue.error ?? units.error} action="Terbitkan kartu">
    <label>Nomor kartu / kunci<input name="cardNo" required minLength={2} maxLength={40} placeholder="Nomor tercetak di kartu" style={{ textTransform: 'uppercase' }} /></label>
    <label>Jenis<select name="kind" defaultValue="CARD">{Object.entries(CARD_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {fixedHolder ? <label>Pemegang<input readOnly value={member ? `${member.name} (${RELATIONS[member.relation]})` : `${household!.headName} (${RESIDENT_TYPES[household!.type]})`} /></label>
      : <>
        <label>Pemegang<select value={holder} onChange={(event) => setHolder(event.target.value)}>{['STAFF', 'OTHER', 'TENANT', 'OWNER'].map((value) => <option key={value} value={value}>{CARD_HOLDERS[value]}</option>)}</select></label>
        {(holder === 'TENANT' || holder === 'OWNER') ? <label>Unit<select name="unitId" required><option value="">Pilih unit</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
          : <label>Nama pemegang<input name="holderName" required minLength={2} maxLength={120} /></label>}
      </>}
    <label>Area akses<input name="accessAreas" maxLength={200} placeholder="Lobi, lift Tower A, parkir B1" /></label>
    <label>Berlaku sampai<input name="validUntil" type="date" /><small className="text-muted">Kosongkan: penyewa otomatis sampai akhir sewa</small></label>
  </Form>;
}

function CardTable({ rows, showUnit }: { rows: AccessCard[]; showUnit?: boolean }) {
  const { can } = useAuth();
  const [changing, setChanging] = useState<{ card: AccessCard; status: string }>();
  return <>
    <DataTable rows={rows} empty="Belum ada kartu" columns={[
      { label: 'Kartu', render: (row) => <><b>{row.cardNo}</b><p className="text-xs text-muted">{CARD_KINDS[row.kind] ?? row.kind}{row.accessAreas && ` · ${row.accessAreas}`}</p></> },
      ...(showUnit ? [{ label: 'Unit', render: (row: AccessCard) => row.unitNumber ?? '—' }] : []),
      { label: 'Pemegang', render: (row) => <>{row.holderName}<p className="text-xs text-muted">{CARD_HOLDERS[row.holderType]}</p></> },
      { label: 'Berlaku', render: (row) => <>{row.validUntil ? `s/d ${fd(row.validUntil, true)}` : 'Tanpa batas'}<p className="text-xs text-muted">Terbit {when(row.issuedAt)}</p></> },
      { label: 'Status', render: (row) => <><Chip color={CARD_COLORS[row.status] ?? '--gry'}>{CARD_STATUS[row.status] ?? row.status}</Chip>{row.statusReason && <p className="text-xs text-muted">{row.statusReason}</p>}</> },
      { label: 'Aksi', render: (row) => can('access.card.manage') && <div className="flex flex-wrap gap-2">
        {row.status === 'ACTIVE' && <><button className="btn s" onClick={() => setChanging({ card: row, status: 'RETURNED' })}>Dikembalikan</button>
          <button className="btn s" onClick={() => setChanging({ card: row, status: 'BLOCKED' })}>Blokir</button>
          <button className="btn s d" onClick={() => setChanging({ card: row, status: 'LOST' })}>Hilang</button></>}
        {row.status === 'BLOCKED' && <><button className="btn s" onClick={() => setChanging({ card: row, status: 'ACTIVE' })}>Aktifkan</button>
          <button className="btn s" onClick={() => setChanging({ card: row, status: 'RETURNED' })}>Dikembalikan</button></>}
      </div> },
    ]} />
    {changing && <CardStatusDialog card={changing.card} status={changing.status} onClose={() => setChanging(undefined)} />}
  </>;
}

function CardStatusDialog({ card, status, onClose }: { card: AccessCard; status: string; onClose: () => void }) {
  const toast = useToast();
  const change = useWrite((form: FormData) => post(`/access-cards/${card.id}/status`, { status, reason: Text(form, 'reason') || undefined }),
    () => { toast(`Kartu ${card.cardNo}: ${CARD_STATUS[status]?.toLowerCase()}`); onClose(); });
  const needsReason = status === 'BLOCKED' || status === 'LOST';
  return <Modal open title={`${CARD_STATUS[status]} · kartu ${card.cardNo}`} onClose={() => { if (!change.isPending) onClose(); }}>
    <Form onSubmit={(form) => change.mutate(form)} pending={change.isPending} error={change.error} action="Simpan">
      <p className="note md:col-span-2">{status === 'LOST' ? 'Kartu hilang tidak bisa diaktifkan lagi; terbitkan kartu baru bila perlu.' : status === 'RETURNED' ? 'Kartu diterima kembali dari pemegangnya.' : status === 'BLOCKED' ? 'Kartu tidak bisa dipakai sampai diaktifkan lagi.' : 'Kartu bisa dipakai lagi.'}</p>
      <label className="md:col-span-2">Alasan{needsReason ? '' : ' (opsional)'}<textarea name="reason" required={needsReason} maxLength={300} /></label>
    </Form>
  </Modal>;
}

// ───────────────────────── Kartu akses ─────────────────────────

function CardsTab() {
  const filters = useFilters({ status: 'ACTIVE' }, 'kind');
  const list = useList<AccessCard>(`/access-cards?${filters.params}`);
  const counts = (list.result.data?.meta?.counts ?? {}) as Record<string, number>;
  const [issuing, setIssuing] = useState(false);
  return <div className="space-y-4">
    <div className="kpis report-kpis">
      {Object.entries(CARD_STATUS).map(([value, label]) => <Kpi key={value} label={label} value={counts[value] ?? 0} icon={KeyRound} color={CARD_COLORS[value]} />)}
    </div>
    <Card title="Kartu akses" subtitle="Kartu penyewa diblokir otomatis saat check-out." actions={<button className="btn p" onClick={() => setIssuing(true)}><Plus size={17} aria-hidden />Terbitkan kartu</button>}>
      <ListFilters filters={filters} search="Nomor kartu, pemegang, atau unit" status={CARD_STATUS} kind={{ label: 'Jenis', options: CARD_KINDS }} period={false} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <CardTable rows={list.result.data?.data ?? []} showUnit />{list.pages}
      </QueryState>
    </Card>
    <Modal side open={issuing} title="Terbitkan kartu akses" description="Untuk penghuni, buka Penghuni › Detail unit agar kartu terhubung ke anggota hunian." onClose={() => setIssuing(false)}>
      {issuing && <IssueCardForm onDone={() => setIssuing(false)} />}
    </Modal>
  </div>;
}
