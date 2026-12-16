'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePrint } from '@/features/print/usePrint';
import { usePropertyPicker } from '@/features/building/usePropertyPicker';
import Link from 'next/link';
import { CodeInput, patrolUrl, qrDataUrl } from './QrCode';
import { CAMERA_COLORS, CAMERA_STATUS, when } from './labels';

type Checkpoint = { id: string; propertyId: string; name: string; location: string | null; code: string; sort: number; isActive: boolean; lastScannedAt: string | null };
type Scan = {
  id: string; checkpointId: string; scannedAt: string; condition: 'OK' | 'ISSUE'; note: string | null; incidentId: string | null; checkpoint: { name: string; location: string | null };
  latitude: number | null; longitude: number | null; accuracyM: number | null;
};
export type Round = {
  id: string; code: string; propertyId: string; status: string; startedAt: string; finishedAt: string | null; checkpointTotal: number; notes: string | null;
  startedByName: string | null; scans: Scan[]; remaining: { id: string; name: string; location: string | null }[];
};
type RoundRow = Omit<Round, 'scans' | 'remaining'> & { scanned: number; issues: number };
type Camera = {
  id: string; propertyId: string; name: string; location: string | null; status: string; lastCheckedAt: string | null; lastCheckedByName: string | null;
  notes: string | null; isActive: boolean; ticket: { id: string; status: string } | null;
};

const TABS = [['', 'Ronde patroli', 'security.patrol'], ['cctv', 'CCTV', ''], ['titik', 'Titik patroli', 'security.manage']] as const;

/** Patroli & CCTV: ronde (?tab=), cek kamera (?tab=cctv), kelola titik patroli + cetak QR (?tab=titik). */
export function PatrolPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : tabs[0]?.[0] ?? '';
  return <>
    <PageHeader title="Patroli & CCTV" subtitle="Ronde patroli dengan pindai QR di setiap titik, dan pengecekan kamera CCTV." actions={can('report.operational') && <Link className="btn" href="/laporan/patroli">Laporan patroli</Link>} />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan patroli">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/patroli?tab=${value}` : '/patroli', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'titik' ? <CheckpointsTab /> : tab === 'cctv' ? <CctvTab /> : <RoundsTab />}
  </>;
}

function RoundsTab() {
  const toast = useToast();
  const picker = usePropertyPicker();
  const current = useResource<Round | null>('/patrol/current');
  const filters = useFilters();
  const history = useList<RoundRow>(`/patrol/rounds?${filters.params}`);
  const [code, setCode] = useState<string>();
  const [openId, setOpenId] = useState<string>();
  const start = useWrite(() => post<Round>('/patrol/rounds', { propertyId: picker.propertyId }), ({ data }) => toast(`Ronde ${data.code} dimulai`));
  const scan = useWrite((form: FormData) => post<{ checkpoint: string; incidentCode: string | null }>(`/patrol/rounds/${current.data!.id}/scan`, {
    code, condition: Text(form, 'condition'), note: Text(form, 'note') || undefined, reportIncident: form.get('reportIncident') === 'on',
  }), ({ data }) => { toast(`${data.checkpoint} tercatat${data.incidentCode ? ` · laporan ${data.incidentCode} dibuat` : ''}`); setCode(undefined); });
  const finish = useWrite((form: FormData) => post(`/patrol/rounds/${current.data!.id}/finish`, { notes: Text(form, 'notes') || undefined }), () => toast('Ronde patroli selesai'));
  const round = current.data;

  return <div className="space-y-4">
    <QueryState pending={current.isPending} error={current.error}>
      {round ? <Card title={`Ronde ${round.code}`} subtitle={`Mulai ${when(round.startedAt)} · ${round.scans.length} dari ${round.checkpointTotal} titik`} actions={<Link className="btn" href="/patroli/scan">Mode pindai HP</Link>}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <CodeInput label="Kode titik patroli" onCode={(value) => { scan.reset(); setCode(value.toUpperCase()); }} />
            <div><h3 className="mb-1 text-sm font-bold">Belum dipindai ({round.remaining.length})</h3>
              {round.remaining.length ? <ul className="text-sm">{round.remaining.map((row) => <li key={row.id}>• {row.name}{row.location && <span className="text-muted"> · {row.location}</span>}</li>)}</ul> : <p className="text-sm text-muted">Semua titik sudah dipindai.</p>}
            </div>
          </div>
          <div><h3 className="mb-1 text-sm font-bold">Sudah dipindai</h3><ScanList scans={round.scans} /></div>
        </div>
        <div className="mt-4 border-t pt-4">
          <Form onSubmit={(form) => finish.mutate(form)} pending={finish.isPending} error={finish.error} action="Selesaikan ronde">
            <label className="md:col-span-2">Catatan ronde{round.remaining.length > 0 && ' (wajib: jelaskan titik yang terlewat)'}<input name="notes" maxLength={500} required={round.remaining.length > 0} /></label>
          </Form>
        </div>
      </Card> : <Card title="Mulai ronde patroli" actions={<Link className="btn" href="/patroli/scan">Mode pindai HP</Link>}>
        <div className="flex flex-wrap items-end gap-3">{picker.select}
          <button className="btn p" disabled={start.isPending || !picker.propertyId} onClick={() => start.mutate(undefined)}>Mulai patroli</button>
        </div>
        {Boolean(start.error) && <ErrorState error={start.error} />}
      </Card>}
    </QueryState>
    <Card title="Riwayat patroli">
      <ListFilters filters={filters} periodLabel="Tanggal" />
      <QueryState pending={history.result.isPending} error={history.result.error}>
        <DataTable rows={history.result.data?.data ?? []} empty="Belum ada ronde patroli" columns={[
          { label: 'Ronde', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{row.startedByName}</p></> },
          { label: 'Waktu', render: (row) => <>{when(row.startedAt)}{row.finishedAt && <p className="text-xs text-muted">selesai {when(row.finishedAt)}</p>}</> },
          { label: 'Titik', render: (row) => <Chip color={row.scanned >= row.checkpointTotal ? '--grn' : '--amb'}>{row.scanned} / {row.checkpointTotal}</Chip> },
          { label: 'Temuan', render: (row) => row.issues ? <Chip color="--red">{row.issues} masalah</Chip> : '—' },
          { label: 'Catatan', render: (row) => row.status === 'IN_PROGRESS' ? <Chip color="--blu">Berjalan</Chip> : row.notes ?? '' },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Detail</button> },
        ]} />{history.pages}
      </QueryState>
    </Card>
    <Modal open={!!code} title={`Titik ${code}`} onClose={() => { if (!scan.isPending) setCode(undefined); }}>
      {code && <ScanForm onSubmit={(form) => scan.mutate(form)} pending={scan.isPending} error={scan.error} />}
    </Modal>
    <Modal open={!!openId} wide title="Detail ronde" onClose={() => setOpenId(undefined)}>{openId && <RoundDetail id={openId} />}</Modal>
  </div>;
}

function ScanForm({ onSubmit, pending, error }: { onSubmit: (form: FormData) => void; pending: boolean; error: unknown }) {
  const [issue, setIssue] = useState(false);
  return <Form onSubmit={onSubmit} pending={pending} error={error} action="Catat titik">
    <label>Kondisi<select name="condition" onChange={(event) => setIssue(event.target.value === 'ISSUE')}><option value="OK">Aman</option><option value="ISSUE">Ada masalah</option></select></label>
    <label>Catatan{issue && ' (wajib)'}<input name="note" maxLength={500} required={issue} placeholder={issue ? 'Lampu mati, pintu darurat terbuka, …' : ''} /></label>
    {issue && <label className="flex items-center md:col-span-2"><input type="checkbox" name="reportIncident" />Buat laporan kejadian dari temuan ini</label>}
  </Form>;
}

function ScanList({ scans }: { scans: Scan[] }) {
  if (!scans.length) return <p className="text-sm text-muted">Belum ada.</p>;
  return <ul className="space-y-1 text-sm">{scans.map((scan) => <li key={scan.id}>
    <Chip color={scan.condition === 'OK' ? '--grn' : '--red'}>{scan.condition === 'OK' ? 'Aman' : 'Masalah'}</Chip> <b>{scan.checkpoint.name}</b>
    <span className="text-muted"> · {new Date(scan.scannedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}{scan.note && ` · ${scan.note}`}</span>
    {scan.latitude !== null && scan.longitude !== null && <> · <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${scan.latitude},${scan.longitude}`}>GPS ±{scan.accuracyM} m</a></>}
  </li>)}</ul>;
}

function RoundDetail({ id }: { id: string }) {
  const round = useResource<Round>(`/patrol/rounds/${id}`);
  return <QueryState pending={round.isPending} error={round.error}>{round.data && <div className="space-y-3">
    <p className="text-sm"><b>{round.data.code}</b> · {round.data.startedByName} · {when(round.data.startedAt)}{round.data.finishedAt && ` – ${when(round.data.finishedAt)}`}</p>
    <ScanList scans={round.data.scans} />
    {round.data.notes && <p className="note">Catatan: {round.data.notes}</p>}
  </div>}</QueryState>;
}

function CheckpointsTab() {
  const toast = useToast();
  const { user } = useAuth();
  const picker = usePropertyPicker();
  const list = useResource<Checkpoint[]>(`/patrol/checkpoints?all=1&propertyId=${picker.propertyId}`, !!picker.propertyId);
  const [creating, setCreating] = useState(false);
  const { print, printing, portal } = usePrint();
  const save = useWrite((form: FormData) => post<Checkpoint>('/patrol/checkpoints', {
    propertyId: picker.propertyId, name: Text(form, 'name'), location: Text(form, 'location') || undefined, sort: NumberField(form, 'sort') || 0,
  }), ({ data }) => { toast(`Titik ${data.name} ditambahkan`); setCreating(false); });
  const toggle = useWrite((row: Checkpoint) => patch(`/patrol/checkpoints/${row.id}`, { isActive: !row.isActive }));
  const active = (list.data ?? []).filter((row) => row.isActive);
  const propertyName = picker.properties.data?.find((row) => row.id === picker.propertyId)?.name ?? '';

  async function printSheet(rows: Checkpoint[]) {
    const codes = await Promise.all(rows.map((row) => qrDataUrl(patrolUrl(row.code), 200)));
    print(<article className="doc">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10mm' }}>
        {rows.map((row, index) => <div key={row.id} style={{ border: '1px dashed #999', padding: '6mm', textAlign: 'center', breakInside: 'avoid' }}>
          <p style={{ fontSize: '9pt' }}>{user?.company?.name} · {propertyName}</p>
          <p style={{ fontSize: '13pt' }}><b>TITIK PATROLI</b></p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={codes[index]} width={180} height={180} alt="" style={{ margin: '3mm auto' }} />
          <p style={{ fontSize: '12pt' }}><b>{row.name}</b></p>
          {row.location && <p style={{ fontSize: '9pt' }}>{row.location}</p>}
          <p style={{ fontSize: '10pt', letterSpacing: '2pt' }}>{row.code}</p>
          <p style={{ fontSize: '8pt' }}>Pindai dengan HP petugas saat patroli</p>
        </div>)}
      </div>
    </article>, 'A4', `QR titik patroli ${propertyName}`);
  }

  return <div className="space-y-4">
    <Modal side open={creating} title="Tambah titik patroli" onClose={() => { if (!save.isPending) setCreating(false); }}>
      <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Tambah titik" disabled={!picker.propertyId}>
        <label>Nama titik<input name="name" required minLength={2} maxLength={100} placeholder="Pintu darurat lantai 3" /></label>
        <label>Lokasi / petunjuk<input name="location" maxLength={150} /></label>
        <label>Urutan<input name="sort" type="number" min={0} max={999} defaultValue={(list.data?.length ?? 0) + 1} /></label>
      </Form>
    </Modal>
    <Card title="Titik patroli" actions={<div className="row">{active.length > 0 && <button className="btn" disabled={printing} onClick={() => void printSheet(active)}>Cetak semua QR</button>}<button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tambah titik</button></div>}>
      {picker.properties.data && picker.properties.data.length > 1 && <div className="mb-4">{picker.select}</div>}
      <p className="note mb-3">Tempel QR di setiap titik. Satpam memindainya dengan HP (tombol Pindai di menu Pindai patroli, atau kamera HP biasa) saat patroli; kodenya juga bisa diketik.</p>
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={list.isPending && !!picker.propertyId} error={list.error}>
        <DataTable rows={list.data ?? []} empty="Belum ada titik patroli" columns={[
          { label: 'Urutan', render: (row) => row.sort },
          { label: 'Titik', render: (row) => <><b>{row.name}</b>{row.location && <p className="text-xs text-muted">{row.location}</p>}</> },
          { label: 'Kode', render: (row) => <code>{row.code}</code> },
          { label: 'Terakhir dipindai', render: (row) => row.lastScannedAt ? when(row.lastScannedAt) : 'Belum pernah' },
          { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            {row.isActive && <button className="btn s" disabled={printing} onClick={() => void printSheet([row])}>Cetak QR</button>}
            <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div> },
        ]} />
      </QueryState>
    </Card>
    {portal}
  </div>;
}

function CctvTab() {
  const toast = useToast();
  const { can } = useAuth();
  const picker = usePropertyPicker();
  const list = useResource<Camera[]>(`/cctv?all=1&propertyId=${picker.propertyId}`, !!picker.propertyId);
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState<Camera>();
  const [status, setStatus] = useState('ONLINE');
  const save = useWrite((form: FormData) => post<Camera>('/cctv', { propertyId: picker.propertyId, name: Text(form, 'name'), location: Text(form, 'location') || undefined }),
    ({ data }) => { toast(`Kamera ${data.name} ditambahkan`); setCreating(false); });
  const check = useWrite((form: FormData) => post<Camera>(`/cctv/${checking!.id}/check`, { status: Text(form, 'status'), notes: Text(form, 'notes') || undefined }),
    ({ data }) => { toast(data.status === 'ONLINE' ? 'Kamera normal' : 'Kondisi kamera dicatat, tiket maintenance dibuat'); setChecking(undefined); });
  const toggle = useWrite((row: Camera) => patch(`/cctv/${row.id}`, { isActive: !row.isActive }));
  const rows = (list.data ?? []).filter((row) => row.isActive || can('security.manage'));
  const problems = rows.filter((row) => row.isActive && row.status !== 'ONLINE').length;

  return <div className="space-y-4">
    <Modal side open={creating} title="Tambah kamera" onClose={() => { if (!save.isPending) setCreating(false); }}>
      <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Tambah kamera" disabled={!picker.propertyId}>
        <label>Nama / nomor kamera<input name="name" required minLength={2} maxLength={100} placeholder="CAM-01" /></label>
        <label>Lokasi<input name="location" maxLength={150} placeholder="Parkir B1 sisi timur" /></label>
      </Form>
    </Modal>
    <Card title="Kamera CCTV" subtitle={problems ? `${problems} kamera bermasalah` : undefined} actions={can('security.manage') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tambah kamera</button>}>
      {picker.properties.data && picker.properties.data.length > 1 && <div className="mb-4">{picker.select}</div>}
      <p className="note mb-3">Kamera yang dicatat mati atau rusak otomatis dibuatkan tiket maintenance (sekali, selama tiketnya masih terbuka).</p>
      {Boolean(toggle.error) && <ErrorState error={toggle.error} />}
      <QueryState pending={list.isPending && !!picker.propertyId} error={list.error}>
        <DataTable rows={rows} empty="Belum ada kamera" columns={[
          { label: 'Kamera', render: (row) => <><b>{row.name}</b>{row.location && <p className="text-xs text-muted">{row.location}</p>}</> },
          { label: 'Kondisi', render: (row) => <>{row.isActive ? <Chip color={CAMERA_COLORS[row.status]}>{CAMERA_STATUS[row.status]}</Chip> : <Chip color="--gry">Nonaktif</Chip>}
            {row.notes && row.status !== 'ONLINE' && <p className="text-xs text-muted">{row.notes}</p>}</> },
          { label: 'Terakhir dicek', render: (row) => row.lastCheckedAt ? <>{when(row.lastCheckedAt)}<p className="text-xs text-muted">{row.lastCheckedByName}</p></> : 'Belum pernah' },
          { label: 'Tiket', render: (row) => row.ticket ? <Chip color={['COMPLETED', 'VERIFIED', 'CLOSED'].includes(row.ticket.status) ? '--grn' : '--amb'}>{['COMPLETED', 'VERIFIED', 'CLOSED'].includes(row.ticket.status) ? 'Tiket selesai' : 'Tiket terbuka'}</Chip> : '—' },
          { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2">
            {row.isActive && can('security.patrol') && <button className="btn s p" onClick={() => { check.reset(); setStatus('ONLINE'); setChecking(row); }}>Cek</button>}
            {can('security.manage') && <button className="btn s" disabled={toggle.isPending} onClick={() => toggle.mutate(row)}>{row.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>}
          </div> },
        ]} />
      </QueryState>
    </Card>
    <Modal open={!!checking} title={checking && `Cek ${checking.name}`} onClose={() => { if (!check.isPending) setChecking(undefined); }}>
      {checking && <Form onSubmit={(form) => check.mutate(form)} pending={check.isPending} error={check.error} action="Simpan">
        <label>Kondisi<select name="status" value={status} onChange={(event) => setStatus(event.target.value)}>{Object.entries(CAMERA_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Catatan{status !== 'ONLINE' && ' (wajib)'}<input name="notes" maxLength={300} required={status !== 'ONLINE'} /></label>
      </Form>}
    </Modal>
  </div>;
}
