'use client';

import { useState } from 'react';
import { Card, Chip, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { get, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Unit } from '@/features/bookings/types';
import { IncidentForm } from './IncidentsPage';
import { CodeInput } from './QrCode';
import { VisitorPassButton, type PassVisitor } from './VisitorPass';
import { DIRECTIONS, SUBJECTS, when } from './labels';

type GateLog = { id: string; direction: string; subject: string; name: string | null; vehiclePlate: string | null; unitNumber: string | null; notes: string | null; recordedAt: string; recordedByName: string | null };
type Inside = {
  vehicles: { id: string; vehiclePlate: string; subject: string; name: string | null; unitNumber: string | null; since: string }[];
  visitors: { id: string; name: string; vehiclePlate: string | null; passCode: string | null; unitNumber: string | null; since: string }[];
};

/** Pos jaga: catat keluar-masuk, cek kartu tamu, lihat siapa yang masih di dalam, dan tombol darurat. */
export function GatePage() {
  const toast = useToast();
  const { can } = useAuth();
  const units = useResource<Unit[]>('/units');
  const inside = useResource<Inside>('/gate/inside');
  const filters = useFilters({}, 'subject');
  const list = useList<GateLog>(`/gate-logs?${filters.params}`);
  const [formKey, setFormKey] = useState(0);
  const [emergency, setEmergency] = useState(false);
  const [pass, setPass] = useState<PassVisitor>();
  const [lookupError, setLookupError] = useState<unknown>();
  const save = useWrite((form: FormData) => post('/gate-logs', {
    direction: Text(form, 'direction'), subject: Text(form, 'subject'), name: Text(form, 'name') || undefined, vehiclePlate: Text(form, 'vehiclePlate') || undefined,
    unitId: Text(form, 'unitId') || undefined, notes: Text(form, 'notes') || undefined,
  }), () => { toast('Tercatat'); setFormKey((key) => key + 1); });
  const out = useWrite((code: string) => post<PassVisitor>(`/visitor-pass/${code}/check-out`), ({ data }) => { toast(`${data.name} tercatat keluar`); setPass(undefined); });
  const plateOut = useWrite((row: Inside['vehicles'][number]) => post('/gate-logs', { direction: 'OUT', subject: row.subject, name: row.name ?? undefined, vehiclePlate: row.vehiclePlate }),
    () => toast('Kendaraan tercatat keluar'));

  async function lookup(code: string) {
    setLookupError(undefined);
    try { setPass((await get<PassVisitor>(`/visitor-pass/${encodeURIComponent(code.toUpperCase())}`)).data); out.reset(); }
    catch (error) { setPass(undefined); setLookupError(error); }
  }

  return <>
    <PageHeader title="Pos jaga" subtitle="Catat keluar-masuk orang dan kendaraan, cek kartu tamu, dan kirim tanda darurat."
      actions={can('incident.report') && <button className="btn p" style={{ background: 'var(--red)' }} onClick={() => setEmergency(true)}>Darurat</button>} />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Catat keluar / masuk">
        <Form key={formKey} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Catat">
          <label>Arah<select name="direction" required>{Object.entries(DIRECTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Siapa<select name="subject" required defaultValue="RESIDENT">{Object.entries(SUBJECTS).filter(([value]) => value !== 'VISITOR').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Nama<input name="name" maxLength={120} /></label>
          <label>Plat nomor<input name="vehiclePlate" maxLength={20} placeholder="B 1234 XY" style={{ textTransform: 'uppercase' }} /></label>
          <label>Unit<select name="unitId"><option value="">Tidak ada</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
          <label>Catatan<input name="notes" maxLength={300} placeholder="Keperluan, barang dibawa" /></label>
        </Form>
        <p className="note mt-3">Tamu dicatat di Buku tamu agar mendapat kartu tamu; keluarnya cukup dengan memindai kartu di sini.</p>
      </Card>
      <Card title="Kartu tamu">
        <CodeInput label="Kode kartu tamu" onCode={(code) => void lookup(code)} />
        {Boolean(lookupError) && <ErrorState error={lookupError} />}
        {pass && <div className="mt-3 space-y-2 rounded-lg border p-3">
          <p><b>{pass.name}</b> · unit {pass.unitNumber}{pass.vehiclePlate && ` · ${pass.vehiclePlate}`}</p>
          <p className="text-sm text-muted">{pass.purpose} · masuk {when(pass.arrivedAt)}</p>
          {pass.departedAt
            ? <Chip color="--gry">Sudah keluar {when(pass.departedAt)}</Chip>
            : <div className="flex gap-2"><button className="btn p" disabled={out.isPending} onClick={() => out.mutate(pass.passCode!)}>Catat keluar</button><VisitorPassButton visitor={pass} /></div>}
          {Boolean(out.error) && <ErrorState error={out.error} />}
        </div>}
      </Card>
    </div>
    <Card title="Masih di dalam" className="mt-4">
      <QueryState pending={inside.isPending} error={inside.error}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-bold">Tamu ({inside.data?.visitors.length ?? 0})</h3>
            <DataTable rows={inside.data?.visitors ?? []} empty="Tidak ada tamu di dalam" columns={[
              { label: 'Tamu', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">Unit {row.unitNumber}{row.vehiclePlate && ` · ${row.vehiclePlate}`}</p></> },
              { label: 'Sejak', render: (row) => when(row.since) },
              { label: 'Kartu', render: (row) => row.passCode && <code>{row.passCode}</code> },
            ]} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold">Kendaraan ({inside.data?.vehicles.length ?? 0})</h3>
            {Boolean(plateOut.error) && <ErrorState error={plateOut.error} />}
            <DataTable rows={inside.data?.vehicles ?? []} empty="Tidak ada kendaraan tercatat masuk" columns={[
              { label: 'Plat', render: (row) => <><b>{row.vehiclePlate}</b><p className="text-xs text-muted">{SUBJECTS[row.subject]}{row.name && ` · ${row.name}`}{row.unitNumber && ` · unit ${row.unitNumber}`}</p></> },
              { label: 'Sejak', render: (row) => when(row.since) },
              { label: 'Aksi', render: (row) => row.subject !== 'VISITOR' && <button className="btn s" disabled={plateOut.isPending} onClick={() => plateOut.mutate(row)}>Keluar</button> },
            ]} />
          </div>
        </div>
      </QueryState>
    </Card>
    <Card title="Log keluar-masuk" className="mt-4">
      <ListFilters filters={filters} search="Nama, plat, atau catatan" status={DIRECTIONS} statusAll="Masuk & keluar" kind={{ label: 'Siapa', options: SUBJECTS }} periodLabel="Tanggal" />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada catatan" columns={[
          { label: 'Waktu', render: (row) => <>{when(row.recordedAt)}<p className="text-xs text-muted">{row.recordedByName}</p></> },
          { label: 'Arah', render: (row) => <Chip color={row.direction === 'IN' ? '--grn' : '--gry'}>{DIRECTIONS[row.direction]}</Chip> },
          { label: 'Siapa', render: (row) => <>{row.name ?? '—'}<p className="text-xs text-muted">{SUBJECTS[row.subject]}{row.unitNumber && ` · unit ${row.unitNumber}`}</p></> },
          { label: 'Kendaraan', render: (row) => row.vehiclePlate ?? '—' },
          { label: 'Catatan', render: (row) => row.notes ?? '' },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={emergency} wide title="Tanda darurat" onClose={() => setEmergency(false)}>
      {emergency && <IncidentForm emergency onDone={(incident) => { toast(`Darurat ${incident.code} terkirim ke petugas keamanan dan admin`); setEmergency(false); }} />}
    </Modal>
  </>;
}
