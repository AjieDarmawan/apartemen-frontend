'use client';

import { useState } from 'react';
import { Attachments } from '@/components/Attachments';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ASSET_CATEGORIES, CONDITION_COLORS, CONDITIONS } from './labels';

type Inspection = {
  id: string; result: string; conditionAfter: string; notes: string | null; recommendation: string | null; submittedAt: string; inspectorName: string | null;
  answers: { item: string; ok: boolean; note?: string }[]; asset: { code: string; name: string; location: string } | null; followUp: { code: string | null } | null;
};
type Template = { id: string; category: string; items: string[] };
const RESULTS: Record<string, string> = { PASS: 'Semua baik', NEEDS_ATTENTION: 'Ada temuan', FAIL: 'Rusak' };
const RESULT_COLORS: Record<string, string> = { PASS: '--grn', NEEDS_ATTENTION: '--amb', FAIL: '--red' };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

/** Laporan inspeksi dari aplikasi Teknisi, dan daftar pertanyaannya per kategori aset. */
export function InspectionsTab() {
  const { can } = useAuth();
  const [findings, setFindings] = useState(true);
  const list = useList<Inspection>(`/asset-inspections${findings ? '?findings=1' : ''}`);
  const [open, setOpen] = useState<Inspection>();
  const [editing, setEditing] = useState(false);
  return <Card title="Hasil pemeriksaan" subtitle="Dikirim teknisi dari aplikasi." actions={<div className="flex flex-wrap gap-2">
    {([[true, 'Temuan belum ditindak'], [false, 'Semua']] as const).map(([value, label]) => <button key={label} className={`btn s${findings === value ? ' p' : ''}`} aria-pressed={findings === value} onClick={() => setFindings(value)}>{label}</button>)}
    {can('asset.manage') && <button className="btn s" onClick={() => setEditing(true)}>Atur pertanyaan</button>}
  </div>}>
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty={findings ? 'Tidak ada temuan yang menunggu' : 'Belum ada laporan inspeksi'} columns={[
        { label: 'Aset', render: (row) => <><b>{row.asset?.name ?? '—'}</b><p className="text-xs text-muted">{row.asset?.code} · {row.asset?.location}</p></> },
        { label: 'Diperiksa', render: (row) => <>{when(row.submittedAt)}<p className="text-xs text-muted">{row.inspectorName}</p></> },
        { label: 'Hasil', render: (row) => <><Chip color={RESULT_COLORS[row.result] ?? '--gry'}>{RESULTS[row.result] ?? row.result}</Chip>{row.answers.some((item) => !item.ok) && <p className="text-xs text-muted">{row.answers.filter((item) => !item.ok).map((item) => item.item).join(', ')}</p>}</> },
        { label: 'Kondisi', render: (row) => <Chip color={CONDITION_COLORS[row.conditionAfter] ?? '--gry'}>{CONDITIONS[row.conditionAfter] ?? row.conditionAfter}</Chip> },
        { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row)}>Lihat</button> },
      ]} />{list.pages}
    </QueryState>
    {open && <InspectionDialog row={open} onClose={() => setOpen(undefined)} />}
    {editing && <TemplateDialog onClose={() => setEditing(false)} />}
  </Card>;
}

function InspectionDialog({ row, onClose }: { row: Inspection; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const follow = useWrite(() => post<{ code: string | null }>(`/asset-inspections/${row.id}/follow-up`), ({ data }) => { toast(`Tiket ${data.code ?? ''} dibuat`); onClose(); });
  return <Modal open side title={row.asset?.name ?? 'Inspeksi'} description={`${row.inspectorName ?? ''}, ${when(row.submittedAt)}`} onClose={onClose}>
    <div className="space-y-4">
      <p className="flex flex-wrap gap-2"><Chip color={RESULT_COLORS[row.result] ?? '--gry'}>{RESULTS[row.result] ?? row.result}</Chip><Chip color={CONDITION_COLORS[row.conditionAfter] ?? '--gry'}>Kondisi {CONDITIONS[row.conditionAfter]?.toLowerCase()}</Chip></p>
      <ul className="space-y-2">{row.answers.map((item) => <li key={item.item} className="flex justify-between gap-3"><span>{item.item}{item.note && <p className="text-xs text-muted">{item.note}</p>}</span><Chip color={item.ok ? '--grn' : '--red'}>{item.ok ? 'Baik' : 'Bermasalah'}</Chip></li>)}</ul>
      {row.notes && <p>Catatan: {row.notes}</p>}
      {row.recommendation && <p>Rekomendasi: {row.recommendation}</p>}
      <Attachments ownerType="INSPECTION" ownerId={row.id} readOnly />
      {Boolean(follow.error) && <ErrorState error={follow.error} />}
      {row.followUp ? <p>Sudah ditindak lewat tiket <b>{row.followUp.code}</b>.</p>
        : row.result !== 'PASS' && can('maintenance.create') && <button className="btn p" disabled={follow.isPending} onClick={() => follow.mutate(undefined)}>Buat tiket perbaikan</button>}
    </div>
  </Modal>;
}

function TemplateDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const list = useResource<Template[]>('/inspection-templates');
  const [category, setCategory] = useState('LIFT');
  const current = list.data?.find((row) => row.category === category);
  const save = useWrite((form: FormData) => api(`/inspection-templates/${category}`, { method: 'PUT', body: JSON.stringify({ items: Text(form, 'items').split('\n').map((row) => row.trim()).filter(Boolean) }) }), () => toast('Pertanyaan disimpan'));
  return <Modal open side title="Pertanyaan inspeksi" description="Satu baris satu pertanyaan. Laporan lama tidak berubah." onClose={onClose}>
    <QueryState pending={list.isPending} error={list.error}>
      <Form key={`${category}-${current?.items.join('|')}`} onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan pertanyaan">
        <label className="md:col-span-2">Kategori aset<select value={category} onChange={(event) => setCategory(event.target.value)}>{Object.entries(ASSET_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="md:col-span-2">Yang diperiksa<textarea name="items" required rows={10} defaultValue={current?.items.join('\n')} /></label>
      </Form>
    </QueryState>
  </Modal>;
}
