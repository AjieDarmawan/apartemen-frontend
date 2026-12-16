'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Attachments } from '@/components/Attachments';
import { post } from '@/lib/api';
import type { Unit } from '@/features/bookings/types';
import { LF_CATEGORIES, LF_COLORS, LF_KINDS, LF_STATUS, nowLocal, toIso, when } from './labels';

type Item = {
  id: string; code: string; kind: 'FOUND' | 'LOST'; category: string; description: string; location: string; eventAt: string; personName: string | null; personPhone: string | null;
  unitNumber: string | null; storage: string | null; status: string; claimedByName: string | null; claimNote: string | null; closedAt: string | null;
  recordedByName: string | null; closedByName: string | null; possibleMatches: number;
};

export function LostFoundPage() {
  const toast = useToast();
  const units = useResource<Unit[]>('/units');
  const filters = useFilters({ status: 'OPEN' }, 'category');
  const [kindFilter, setKindFilter] = useState('');
  const list = useList<Item>(`/lost-found?${filters.params}${kindFilter ? `&kind=${kindFilter}` : ''}`);
  const [kind, setKind] = useState<'FOUND' | 'LOST'>('FOUND');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const opened = list.result.data?.data.find((row) => row.id === openId);
  const save = useWrite((form: FormData) => post<Item>('/lost-found', {
    kind, category: Text(form, 'category'), description: Text(form, 'description'), location: Text(form, 'location'), eventAt: toIso(Text(form, 'eventAt')),
    personName: Text(form, 'personName') || undefined, personPhone: Text(form, 'personPhone') || undefined, unitId: Text(form, 'unitId') || undefined, storage: Text(form, 'storage') || undefined,
  }), ({ data }) => { toast(`${data.code} dicatat`); setCreating(false); setOpenId(data.id); });

  return <>
    <PageHeader title="Barang temuan & kehilangan" subtitle="Catat barang yang ditemukan dan laporan kehilangan, lalu serahkan ke pemiliknya."
      actions={<>
        <button className="btn" onClick={() => { setKind('LOST'); setCreating(true); }}>Lapor kehilangan</button>
        <button className="btn p" onClick={() => { setKind('FOUND'); setCreating(true); }}><Plus size={17} aria-hidden />Catat barang temuan</button>
      </>} />
    <div className="space-y-4">
      <Modal side open={creating} title={kind === 'FOUND' ? 'Catat barang temuan' : 'Lapor kehilangan'} onClose={() => { if (!save.isPending) setCreating(false); }}>
        <div className="tabs mb-4" role="tablist" aria-label="Jenis catatan">
          {Object.entries(LF_KINDS).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={kind === value} className={kind === value ? 'on' : ''} onClick={() => setKind(value as 'FOUND' | 'LOST')}>{label}</button>)}
        </div>
        <Form key={kind} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error ?? units.error} action={kind === 'FOUND' ? 'Simpan barang temuan' : 'Simpan laporan kehilangan'}>
          <label>Kategori<select name="category" required><option value="">Pilih kategori</option>{Object.entries(LF_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Ciri-ciri barang<input name="description" required minLength={3} maxLength={500} placeholder="Dompet kulit coklat, ada KTP" /></label>
          <label>{kind === 'FOUND' ? 'Ditemukan di' : 'Hilang di (perkiraan)'}<input name="location" required minLength={2} maxLength={150} /></label>
          <label>Waktu<input name="eventAt" type="datetime-local" defaultValue={nowLocal()} max={nowLocal()} required /></label>
          <label>{kind === 'FOUND' ? 'Penemu' : 'Nama pelapor'}<input name="personName" maxLength={120} required={kind === 'LOST'} /></label>
          <label>No. HP<input name="personPhone" type="tel" maxLength={30} /></label>
          <label>Unit terkait<select name="unitId"><option value="">Tidak ada</option>{units.data?.map((unit) => <option key={unit.id} value={unit.id}>{unit.number}</option>)}</select></label>
          {kind === 'FOUND' && <label>Disimpan di<input name="storage" maxLength={120} placeholder="Lemari pos jaga" /></label>}
        </Form>
      </Modal>
      <Card title="Daftar">
        <div className="mb-3 flex flex-wrap gap-2">
          {[['', 'Semua'], ...Object.entries(LF_KINDS)].map(([value, label]) => <button key={value} type="button" className={`btn s${kindFilter === value ? ' p' : ''}`} onClick={() => setKindFilter(value)}>{label}</button>)}
        </div>
        <ListFilters filters={filters} search="Nomor, ciri-ciri, nama, atau lokasi" status={LF_STATUS} kind={{ label: 'Kategori', options: LF_CATEGORIES }} periodLabel="Tanggal" />
        <QueryState pending={list.result.isPending} error={list.result.error}>
          <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada catatan" columns={[
            { label: 'Nomor', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{LF_KINDS[row.kind]} · {when(row.eventAt)}</p></> },
            { label: 'Barang', render: (row) => <>{row.description}<p className="text-xs text-muted">{LF_CATEGORIES[row.category]}{row.storage && ` · disimpan di ${row.storage}`}</p></> },
            { label: 'Lokasi', render: (row) => row.location },
            { label: 'Orang', render: (row) => <>{row.personName ?? '—'}<p className="text-xs text-muted">{[row.personPhone, row.unitNumber && `unit ${row.unitNumber}`].filter(Boolean).join(' · ')}</p></> },
            { label: 'Status', render: (row) => <><Chip color={LF_COLORS[row.status]}>{LF_STATUS[row.status]}</Chip>
              {row.possibleMatches > 0 && <p className="text-xs text-primary">{row.possibleMatches} {row.kind === 'FOUND' ? 'laporan kehilangan' : 'barang temuan'} sekategori</p>}</> },
            { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Detail</button> },
          ]} />{list.pages}
        </QueryState>
      </Card>
    </div>
    <Modal open={!!opened} wide title={opened && `${opened.code} · ${LF_KINDS[opened.kind]}`} onClose={() => setOpenId(undefined)}>
      {opened && <ItemDetail item={opened} />}
    </Modal>
  </>;
}

function ItemDetail({ item }: { item: Item }) {
  const toast = useToast();
  const [status, setStatus] = useState(item.kind === 'FOUND' ? 'RETURNED' : 'CLOSED');
  const close = useWrite((form: FormData) => post(`/lost-found/${item.id}/close`, { status, claimedByName: Text(form, 'claimedByName') || undefined, claimNote: Text(form, 'claimNote') || undefined }),
    () => toast(status === 'RETURNED' ? 'Barang diserahkan' : 'Catatan ditutup'));
  return <div className="space-y-4">
    <dl className="grid gap-3 text-sm md:grid-cols-2">
      <div><dt className="text-muted">Barang</dt><dd>{item.description} ({LF_CATEGORIES[item.category]})</dd></div>
      <div><dt className="text-muted">Lokasi & waktu</dt><dd>{item.location} · {when(item.eventAt)}</dd></div>
      <div><dt className="text-muted">{item.kind === 'FOUND' ? 'Penemu' : 'Pelapor'}</dt><dd>{item.personName ?? '—'}{item.personPhone && ` · ${item.personPhone}`}</dd></div>
      <div><dt className="text-muted">Dicatat oleh</dt><dd>{item.recordedByName}</dd></div>
      {item.status !== 'OPEN' && <div className="md:col-span-2"><dt className="text-muted">{LF_STATUS[item.status]}</dt>
        <dd>{item.claimedByName && `Diterima ${item.claimedByName}. `}{item.claimNote}<p className="text-xs text-muted">{item.closedByName} · {item.closedAt && when(item.closedAt)}</p></dd></div>}
    </dl>
    <Attachments ownerType="LOST_FOUND" ownerId={item.id} readOnly={item.status !== 'OPEN'} />
    {item.status === 'OPEN' && <Form onSubmit={(form) => close.mutate(form)} pending={close.isPending} error={close.error} action="Simpan">
      <label>Tindakan<select value={status} onChange={(event) => setStatus(event.target.value)}>
        {item.kind === 'FOUND' && <option value="RETURNED">Diserahkan ke pemilik</option>}
        {item.kind === 'FOUND' && <option value="DISPOSED">Dimusnahkan / disumbangkan</option>}
        <option value="CLOSED">{item.kind === 'LOST' ? 'Tutup laporan (ditemukan / dibatalkan)' : 'Tutup'}</option>
      </select></label>
      {status === 'RETURNED' && <label>Diterima oleh<input name="claimedByName" required minLength={2} maxLength={120} /></label>}
      <label className="md:col-span-2">{status === 'RETURNED' ? 'Catatan (bukti kepemilikan yang dicek)' : 'Keterangan'}<input name="claimNote" maxLength={300} required={status !== 'RETURNED'} placeholder={status === 'RETURNED' ? 'KTP dicocokkan, ciri-ciri sesuai' : ''} /></label>
    </Form>}
  </div>;
}
