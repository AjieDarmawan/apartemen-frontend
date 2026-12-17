'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import type { Property } from '@/features/properties/types';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type Announcement = {
  id: string; title: string; body: string; category: string; propertyId: string | null; towerIds: string[]; isPinned: boolean;
  publishAt: string; expiresAt: string | null; cancelledAt: string | null; readCount: number;
};
const CATEGORIES: Record<string, string> = { GENERAL: 'Umum', MAINTENANCE: 'Maintenance', OUTAGE: 'Gangguan', EVENT: 'Kegiatan', EMERGENCY: 'Darurat' };
const CATEGORY_COLORS: Record<string, string> = { GENERAL: '--gry', MAINTENANCE: '--blu', OUTAGE: '--amb', EVENT: '--grn', EMERGENCY: '--red' };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function stateOf(row: Announcement): { key: 'cancelled' | 'scheduled' | 'ended' | 'live'; label: string; color: string } {
  const now = new Date();
  if (row.cancelledAt) return { key: 'cancelled', label: 'Ditarik', color: '--red' };
  if (new Date(row.publishAt) > now) return { key: 'scheduled', label: 'Terjadwal', color: '--blu' };
  if (row.expiresAt && new Date(row.expiresAt) <= now) return { key: 'ended', label: 'Berakhir', color: '--gry' };
  return { key: 'live', label: 'Tayang', color: '--grn' };
}

/** Kabar dari pengelola ke aplikasi Penghuni. */
export function AnnouncementsPage() {
  const { can } = useAuth();
  const list = useList<Announcement>('/announcements');
  const properties = useResource<Property[]>('/properties', can('unit.view')).data ?? [];
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const rows = list.result.data?.data ?? [];
  const open = rows.find((row) => row.id === openId);
  const target = (row: Announcement) => {
    if (!row.propertyId) return 'Semua penghuni';
    const property = properties.find((item) => item.id === row.propertyId);
    const towers = property?.towers.filter((tower) => row.towerIds.includes(tower.id)).map((tower) => tower.name) ?? [];
    return [property?.name ?? 'Satu properti', towers.join(', ')].filter(Boolean).join(' · ');
  };

  return <>
    <Card title="Pengumuman" subtitle="Dibaca penghuni di aplikasi Penghuni."
      actions={<button className="btn p" onClick={() => setCreating(true)}><Plus size={16} aria-hidden />Buat pengumuman</button>}>
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={rows} empty="Belum ada pengumuman" columns={[
          { label: 'Judul', render: (row) => <div className="max-w-sm"><Chip color={CATEGORY_COLORS[row.category] ?? '--gry'}>{CATEGORIES[row.category] ?? row.category}</Chip> <b>{row.title}</b>{row.isPinned && <p className="text-xs text-muted">Disematkan di atas</p>}</div> },
          { label: 'Penerima', render: target },
          { label: 'Terbit', render: (row) => <>{when(row.publishAt)}{row.expiresAt && <p className="text-xs text-muted">sampai {when(row.expiresAt)}</p>}</> },
          { label: 'Dibaca', render: (row) => `${row.readCount} orang` },
          { label: 'Status', render: (row) => { const state = stateOf(row); return <Chip color={state.color}>{state.label}</Chip>; } },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpenId(row.id)}>Lihat</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={creating} title="Buat pengumuman" onClose={() => setCreating(false)} side>
      <CreateForm properties={properties} onDone={() => setCreating(false)} />
    </Modal>
    {open && <Detail row={open} target={target(open)} onClose={() => setOpenId(undefined)} />}
  </>;
}

function CreateForm({ properties, onDone }: { properties: Property[]; onDone: () => void }) {
  const toast = useToast();
  const [propertyId, setPropertyId] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const towers = properties.find((row) => row.id === propertyId)?.towers ?? [];
  const create = useWrite((form: FormData) => {
    // Input datetime-local memakai jam perangkat; server minta waktu dengan zona.
    const stamp = (field: string) => { const value = Text(form, field); return value ? new Date(value).toISOString() : undefined; };
    return post<Announcement>('/announcements', {
      title: Text(form, 'title'), body: Text(form, 'body'), category, propertyId: propertyId || undefined, towerIds: form.getAll('towerIds'),
      isPinned: form.get('isPinned') === 'on', publishAt: stamp('publishAt'), expiresAt: stamp('expiresAt'),
    });
  }, ({ data }) => { toast(stateOf(data).key === 'scheduled' ? 'Pengumuman dijadwalkan' : 'Pengumuman diterbitkan'); onDone(); });

  return <Form onSubmit={(form) => create.mutate(form)} pending={create.isPending} error={create.error} action="Terbitkan">
    <label>Jenis<select value={category} onChange={(event) => setCategory(event.target.value)}>
      {Object.entries(CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <label>Penerima<select value={propertyId} onChange={(event) => setPropertyId(event.target.value)}>
      <option value="">Semua penghuni</option>{properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>
    {category === 'EMERGENCY' && <p className="note md:col-span-2">Tampil sebagai peringatan darurat di beranda penghuni sampai diakhiri.</p>}
    {towers.length > 1 && <div className="md:col-span-2"><p className="mb-1 text-sm">Tower (kosongkan untuk semua tower)</p>
      <div key={propertyId} className="flex flex-wrap gap-x-5 gap-y-2">{towers.map((tower) => <label key={tower.id} className="flex items-center"><input type="checkbox" name="towerIds" value={tower.id} />{tower.name}</label>)}</div>
    </div>}
    <label className="md:col-span-2">Judul<input name="title" required minLength={3} maxLength={150} placeholder="mis. Air mati sementara Sabtu pagi" /></label>
    <label className="md:col-span-2">Isi<textarea name="body" required minLength={3} maxLength={4000} rows={6} /></label>
    <label>Terbit pada (kosong = sekarang)<input name="publishAt" type="datetime-local" /></label>
    <label>Berakhir pada (opsional)<input name="expiresAt" type="datetime-local" /></label>
    <label className="flex items-center md:col-span-2"><input type="checkbox" name="isPinned" />Sematkan di atas daftar</label>
  </Form>;
}

function Detail({ row, target, onClose }: { row: Announcement; target: string; onClose: () => void }) {
  const toast = useToast();
  const act = useWrite((action: 'cancel' | 'end') => post(`/announcements/${row.id}/${action}`).then(() => action), (action) => { toast(action === 'cancel' ? 'Pengumuman ditarik' : 'Pengumuman diakhiri'); onClose(); });
  const state = stateOf(row);
  return <Modal open title={row.title} onClose={onClose} side>
    <div className="space-y-4">
      <p><Chip color={state.color}>{state.label}</Chip> {CATEGORIES[row.category] ?? row.category} · {target}</p>
      <p className="whitespace-pre-wrap">{row.body}</p>
      <p className="text-sm text-muted">Terbit {when(row.publishAt)}{row.expiresAt && `, berakhir ${when(row.expiresAt)}`}. Dibaca {row.readCount} orang.</p>
      {Boolean(act.error) && <ErrorState error={act.error} />}
      {state.key !== 'cancelled' && <div className="flex flex-wrap gap-2">
        {state.key === 'live' && <button className="btn p" disabled={act.isPending} onClick={() => act.mutate('end')}>Akhiri</button>}
        <button className="btn d" disabled={act.isPending} onClick={() => { if (confirm('Tarik pengumuman ini dari aplikasi Penghuni?')) act.mutate('cancel'); }}>Tarik</button>
      </div>}
    </div>
  </Modal>;
}
