'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Attachments } from '@/components/Attachments';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { pageTitle } from '@/features/guide/intros';
import { DetailReports } from '@/features/reports/DetailReports';
import type { Unit } from '@/features/bookings/types';
import { INCIDENT_COLORS, INCIDENT_STATUS, INCIDENT_TYPES, nowLocal, SEVERITIES, SEVERITY_COLORS, toIso, when } from './labels';

export type Incident = {
  id: string; code: string; type: string; severity: string; isEmergency: boolean; occurredAt: string; location: string; unitNumber: string | null;
  description: string; peopleInvolved: string | null; actionTaken: string | null; status: string; resolution: string | null;
  reportedByName: string | null; resolvedByName: string | null; resolvedAt: string | null; patrolScanId: string | null;
};

/** Form lapor kejadian. Mode darurat: jenis & lokasi saja yang wajib, langsung memberi tahu petugas keamanan dan admin. */
export function IncidentForm({ emergency = false, onDone }: { emergency?: boolean; onDone: (incident: Incident) => void }) {
  const units = useResource<Unit[]>('/units');
  const save = useWrite((form: FormData) => post<Incident>('/incidents', {
    type: Text(form, 'type'), severity: emergency ? 'CRITICAL' : Text(form, 'severity'), isEmergency: emergency || form.get('isEmergency') === 'on',
    occurredAt: toIso(Text(form, 'occurredAt')), location: Text(form, 'location'), unitId: Text(form, 'unitId') || undefined,
    description: Text(form, 'description'), peopleInvolved: Text(form, 'peopleInvolved') || undefined, actionTaken: Text(form, 'actionTaken') || undefined,
  }), ({ data }) => onDone(data));
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={emergency ? 'Kirim tanda darurat' : 'Simpan laporan'}>
    {emergency && <p className="note md:col-span-2">Semua petugas keamanan, SPV, dan admin langsung mendapat notifikasi. Hubungi juga layanan darurat (112, pemadam 113, ambulans 118/119) bila perlu.</p>}
    <label>Jenis kejadian<select name="type" required defaultValue={emergency ? 'FIRE' : ''}>
      {!emergency && <option value="">Pilih jenis</option>}
      {Object.entries(INCIDENT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {!emergency && <label>Tingkat<select name="severity" required defaultValue="MEDIUM">{Object.entries(SEVERITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
    <label>Lokasi<input name="location" required minLength={2} maxLength={150} placeholder="Lobi, basement B1, lantai 5" /></label>
    <label>Unit terkait<select name="unitId"><option value="">Tidak ada</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
    {!emergency && <label>Waktu kejadian<input name="occurredAt" type="datetime-local" defaultValue={nowLocal()} max={nowLocal()} required /></label>}
    <label className="md:col-span-2">Apa yang terjadi<textarea name="description" required minLength={5} maxLength={2000} rows={3} /></label>
    {!emergency && <>
      <label className="md:col-span-2">Orang yang terlibat / saksi<input name="peopleInvolved" maxLength={500} /></label>
      <label className="md:col-span-2">Tindakan yang sudah diambil<input name="actionTaken" maxLength={1000} /></label>
      <label className="flex items-center md:col-span-2"><input type="checkbox" name="isEmergency" />Darurat: beri tahu semua petugas keamanan dan admin sekarang</label>
    </>}
  </Form>;
}

const TABS = [['', 'Daftar kejadian', ''], ['laporan', 'Laporan', 'report.operational']] as const;

/** Kejadian & darurat: daftar kejadian (?tab=) dan laporan kejadian keamanan (?tab=laporan). */
export function IncidentsPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  const [creating, setCreating] = useState<'normal' | 'emergency'>();
  const [created, setCreated] = useState<Incident>();
  const toast = useToast();

  return <>
    <PageHeader title={pageTitle('/kejadian', tab)} subtitle="Catat setiap kejadian keamanan, tindak lanjutnya, dan penyelesaiannya."
      actions={<div className="flex gap-2">
        <button className="btn" onClick={() => setCreating('normal')}>Lapor kejadian</button>
        <button className="btn p" style={{ background: 'var(--red)' }} onClick={() => setCreating('emergency')}>Darurat</button>
      </div>} />
    {tabs.length > 1 && <div className="tabs mb-4" role="tablist" aria-label="Tampilan kejadian">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => { setCreated(undefined); router.replace(value ? `/kejadian?tab=${value}` : '/kejadian', { scroll: false }); }}>{label}</button>)}
    </div>}
    {tab === 'laporan' ? <Suspense><DetailReports keys={['incidents']} /></Suspense> : <IncidentList created={created} />}
    <Modal open={!!creating} wide title={creating === 'emergency' ? 'Tanda darurat' : 'Lapor kejadian'} onClose={() => setCreating(undefined)}>
      {creating && <IncidentForm emergency={creating === 'emergency'} onDone={(incident) => {
        toast(`${incident.code} dicatat`); setCreating(undefined); setCreated(incident); if (tab) router.replace('/kejadian', { scroll: false });
      }} />}
    </Modal>
  </>;
}

/** Daftar kejadian. `created` = kejadian yang baru dilaporkan: langsung dibuka detailnya. */
function IncidentList({ created }: { created?: Incident }) {
  const { can } = useAuth();
  const filters = useFilters({ status: 'OPEN,INVESTIGATING' });
  const list = useList<Incident>(`/incidents?${filters.params}`);
  const meta = list.result.data?.meta as { open?: number; emergencies?: number } | undefined;
  const [openId, setOpenId] = useState<string>();
  const [shown, setShown] = useState<Incident>();
  if (created && created !== shown) { setShown(created); setOpenId(created.id); filters.set({ status: '' }); }
  const opened = list.result.data?.data.find((row) => row.id === openId);

  return <>
    {!!meta?.emergencies && <p className="note mb-4" role="alert"><b>{meta.emergencies} kejadian darurat/kritis</b> belum selesai.</p>}
    <Card title="Daftar kejadian" subtitle={meta?.open !== undefined ? `${meta.open} belum selesai` : undefined}>
      <ListFilters filters={filters} search="Nomor, lokasi, atau uraian" status={{ 'OPEN,INVESTIGATING': 'Belum selesai', ...INCIDENT_STATUS }} kind={{ label: 'Jenis', options: INCIDENT_TYPES }} periodLabel="Tanggal kejadian" />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada kejadian" columns={[
          { label: 'Kejadian', render: (row) => <><b>{row.code}</b>{row.isEmergency && <> <Chip color="--red">Darurat</Chip></>}<p className="text-xs text-muted">{when(row.occurredAt)}</p></> },
          { label: 'Jenis', render: (row) => <>{INCIDENT_TYPES[row.type] ?? row.type}<p><Chip color={SEVERITY_COLORS[row.severity]}>{SEVERITIES[row.severity]}</Chip></p></> },
          { label: 'Lokasi', render: (row) => <>{row.location}{row.unitNumber && <p className="text-xs text-muted">Unit {row.unitNumber}</p>}</> },
          { label: 'Uraian', render: (row) => <p className="line-clamp-2 max-w-md text-sm">{row.description}</p> },
          { label: 'Status', render: (row) => <Chip color={INCIDENT_COLORS[row.status]}>{INCIDENT_STATUS[row.status]}</Chip> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Detail</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={!!opened} wide title={opened && `${opened.code} · ${INCIDENT_TYPES[opened.type]}`} onClose={() => setOpenId(undefined)}>
      {opened && <IncidentDetail incident={opened} manage={can('security.manage')} />}
    </Modal>
  </>;
}

function IncidentDetail({ incident, manage }: { incident: Incident; manage: boolean }) {
  const { can } = useAuth();
  const toast = useToast();
  const [action, setAction] = useState<'follow-up' | 'resolve'>();
  const act = useWrite((form: FormData) => post(`/incidents/${incident.id}/${action}`, action === 'resolve' ? { resolution: Text(form, 'text') } : { note: Text(form, 'text') }),
    () => { toast(action === 'resolve' ? 'Kejadian ditutup' : 'Tindak lanjut dicatat'); setAction(undefined); });
  const open = incident.status !== 'RESOLVED';
  return <div className="space-y-4">
    <dl className="grid gap-3 text-sm md:grid-cols-2">
      <div><dt className="text-muted">Status</dt><dd><Chip color={INCIDENT_COLORS[incident.status]}>{INCIDENT_STATUS[incident.status]}</Chip> <Chip color={SEVERITY_COLORS[incident.severity]}>{SEVERITIES[incident.severity]}</Chip></dd></div>
      <div><dt className="text-muted">Waktu</dt><dd>{when(incident.occurredAt)}</dd></div>
      <div><dt className="text-muted">Lokasi</dt><dd>{incident.location}{incident.unitNumber && ` · unit ${incident.unitNumber}`}</dd></div>
      <div><dt className="text-muted">Dilaporkan oleh</dt><dd>{incident.reportedByName ?? '—'}</dd></div>
      <div className="md:col-span-2"><dt className="text-muted">Uraian</dt><dd className="whitespace-pre-line">{incident.description}</dd></div>
      {incident.peopleInvolved && <div className="md:col-span-2"><dt className="text-muted">Orang terlibat / saksi</dt><dd>{incident.peopleInvolved}</dd></div>}
      {incident.actionTaken && <div className="md:col-span-2"><dt className="text-muted">Tindakan</dt><dd className="whitespace-pre-line">{incident.actionTaken}</dd></div>}
      {incident.resolution && <div className="md:col-span-2"><dt className="text-muted">Penyelesaian</dt><dd>{incident.resolution}<p className="text-xs text-muted">{incident.resolvedByName} · {incident.resolvedAt && when(incident.resolvedAt)}</p></dd></div>}
    </dl>
    {incident.patrolScanId && can('security.patrol') && <Attachments ownerType="PATROL_SCAN" ownerId={incident.patrolScanId} readOnly heading="Foto dari temuan patroli" />}
    <Attachments ownerType="INCIDENT" ownerId={incident.id} readOnly={!open} />
    {open && manage && !action && <div className="flex gap-2">
      <button className="btn" onClick={() => { act.reset(); setAction('follow-up'); }}>Tambah tindak lanjut</button>
      <button className="btn p" onClick={() => { act.reset(); setAction('resolve'); }}>Tutup kejadian</button>
    </div>}
    {open && !manage && <p className="note">Tindak lanjut dan penutupan dilakukan oleh kepala keamanan, SPV, atau admin.</p>}
    {action && <Form onSubmit={(form) => act.mutate(form)} pending={act.isPending} error={act.error} action={action === 'resolve' ? 'Tutup kejadian' : 'Simpan tindak lanjut'}>
      <label className="md:col-span-2">{action === 'resolve' ? 'Penyelesaian' : 'Tindakan yang dilakukan'}<textarea name="text" required minLength={3} maxLength={action === 'resolve' ? 1000 : 500} rows={2} /></label>
    </Form>}
  </div>;
}
