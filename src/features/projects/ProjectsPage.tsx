'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, PageHeader } from '@/components/ui';
import { DataTable, QueryState, useList } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { useOptions } from '@/features/purchasing/shared';
import { PROJECT_COLORS, PROJECT_STATUS, type Project } from './labels';
import { ProjectDialog } from './ProjectDialog';
import { ProjectForm } from './ProjectForm';

/** Batang pemakaian anggaran: terpakai + sudah dipesan. */
export function BudgetBar({ project }: { project: Project }) {
  const used = project.spent + project.committed;
  const pct = project.budgetTotal ? Math.round(used * 100 / project.budgetTotal) : 0;
  return <div className="min-w-36"><p className="text-sm tabular-nums">{rp(used)} <span className="text-muted">dari {rp(project.budgetTotal)}</span></p>
    <div className="mt-1 h-1.5 overflow-hidden rounded bg-[var(--soft)]" role="img" aria-label={`${pct}% anggaran terpakai`}><div className="h-full" style={{ width: `${Math.min(pct, 100)}%`, background: pct >= 100 ? 'var(--red)' : pct >= 90 ? 'var(--amb)' : 'var(--grn)' }} /></div></div>;
}

/** Proyek renovasi dan belanja modal: anggaran, persetujuan, progres, biaya, sampai menjadi aset. */
export function ProjectsPage() {
  const router = useRouter();
  const { can } = useAuth();
  const linked = useSearchParams().get('id') ?? undefined;
  const filters = useFilters({});
  const list = useList<Project>(`/projects?${filters.params}`);
  const options = useOptions(can('project.manage'));
  const [creating, setCreating] = useState(false);
  const [picked, setPicked] = useState<string>();
  const openId = picked ?? linked;
  return <>
    <PageHeader title="Proyek & renovasi" subtitle="Renovasi unit, perbaikan besar, dan penataan ruang: anggarannya, progresnya, dan semua biayanya di satu tempat." />
    <Card title="Daftar proyek" actions={can('project.manage') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Buat proyek</button>}>
      <ListFilters filters={filters} search="Nomor, nama, atau area" status={[['APPROVED,IN_PROGRESS', 'Sedang berjalan'], ...Object.entries(PROJECT_STATUS)]} period={false} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada proyek" columns={[
          { label: 'Proyek', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{row.number} · {row.unitNumber ? `Unit ${row.unitNumber}` : row.area}</p></> },
          { label: 'Jadwal', render: (row) => <>{fd(row.actualStart ?? row.plannedStart)} – {fd(row.actualEnd ?? row.plannedEnd, true)}{row.late && <p className="text-xs" style={{ color: 'var(--red)' }}>Lewat dari rencana</p>}</> },
          { label: 'Progres', render: (row) => <span className="tabular-nums">{row.progressPct}%</span> },
          { label: 'Anggaran terpakai', render: (row) => <BudgetBar project={row} /> },
          { label: 'Status', render: (row) => <Chip color={PROJECT_COLORS[row.status]!}>{PROJECT_STATUS[row.status]}</Chip> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setPicked(row.id)}>Buka</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal side open={creating} title="Buat proyek" description="Disimpan sebagai draf dulu. Setelah dicek, ajukan untuk disetujui." onClose={() => setCreating(false)}>
      <QueryState pending={options.isPending} error={options.error}>{options.data && <ProjectForm options={options.data} onDone={(id) => { setCreating(false); setPicked(id); }} />}</QueryState>
    </Modal>
    {openId && <ProjectDialog key={openId} id={openId} options={options.data} onClose={() => { setPicked(undefined); if (linked) router.replace('/proyek', { scroll: false }); }} />}
  </>;
}
