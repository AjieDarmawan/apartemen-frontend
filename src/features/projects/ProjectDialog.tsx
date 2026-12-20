'use client';

import { useState } from 'react';
import { Attachments } from '@/components/Attachments';
import { Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { todayIn } from '@/lib/period';
import { SOURCE_TYPES } from '@/features/accounting/shared';
import { ASSET_CATEGORIES } from '@/features/assets/labels';
import { BILL_STATUS, COLORS, Decide, Facts, FUNDS, onDay, ORDER_STATUS, ReasonDialog, type Ask, type Options } from '@/features/purchasing/shared';
import { BUDGET_CATEGORIES, CHANGE_COLORS, CHANGE_STATUS, PROJECT_COLORS, PROJECT_STATUS, PROJECT_TYPES, TREATMENTS, type ProjectDetail } from './labels';
import { ProjectForm } from './ProjectForm';

type Action = 'edit' | 'progress' | 'budget' | 'schedule' | 'complete' | 'capitalize';

export function ProjectDialog({ id, options, onClose }: { id: string; options?: Options; onClose: () => void }) {
  const detail = useResource<ProjectDetail>(`/projects/${id}`);
  const row = detail.data;
  return <Modal wide open title={row ? `${row.number} · ${row.name}` : 'Proyek'} onClose={onClose}>
    <QueryState pending={detail.isPending} error={detail.error}>{row && <Body project={row} options={options} />}</QueryState>
  </Modal>;
}

const Right = ({ children }: { children: React.ReactNode }) => <span className="tabular-nums">{children}</span>;

function Body({ project, options }: { project: ProjectDetail; options?: Options }) {
  const { can, user } = useAuth();
  const toast = useToast();
  const [action, setAction] = useState<Action>();
  const [ask, setAsk] = useState<Ask>();
  const today = todayIn(user?.company?.timezone);
  const path = `/projects/${project.id}`;
  const { status } = project;
  const manage = can('project.manage');
  const running = ['APPROVED', 'IN_PROGRESS'].includes(status);
  const pending = project.changes.find((change) => change.status === 'PENDING');
  const name = (id: string | null) => (id && project.users[id]) || '—';
  const run = useWrite(({ to, body = {} }: { to: string; body?: object }) => post(`${path}/${to}`, body), () => setAction(undefined));
  const go = (to: string, done: string, body?: object) => run.mutate({ to, body }, { onSuccess: () => toast(done) });
  const choose = (next: Action) => { run.reset(); setAction(action === next ? undefined : next); };
  const button = (key: Action, label: string, primary = false) => <button className={`btn${primary || action === key ? ' p' : ''}`} aria-expanded={action === key} onClick={() => choose(key)}>{label}</button>;
  const value = project.fundedBy === 'SINKING_FUND' ? project.spent : project.cip;
  const left = project.budgetTotal - project.spent - project.committed;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-2">
      <Chip color={PROJECT_COLORS[status]!}>{PROJECT_STATUS[status]}</Chip>
      {running && project.plannedEnd < today && <Chip color="--red">Lewat dari rencana</Chip>}
      <div className="ml-auto flex flex-wrap gap-2">
        {manage && status === 'DRAFT' && <>{options && button('edit', 'Ubah')}<button className="btn p" disabled={run.isPending} onClick={() => go('submit', 'Proyek diajukan untuk disetujui')}>Ajukan persetujuan</button></>}
        {manage && status === 'APPROVED' && <button className="btn p" disabled={run.isPending} onClick={() => go('start', 'Proyek dimulai')}>Mulai dikerjakan</button>}
        {manage && status === 'IN_PROGRESS' && <>{button('progress', 'Catat progres')}{button('complete', 'Selesai')}</>}
        {manage && running && button('schedule', 'Ubah jadwal')}
        {manage && ['APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CAPITALIZED'].includes(status) && !pending && button('budget', 'Ubah anggaran')}
        {can('accounting.journal') && status === 'COMPLETED' && project.treatment === 'CAPITALIZE' && value > 0 && button('capitalize', 'Jadikan aset', true)}
        {manage && (status === 'CAPITALIZED' || (status === 'COMPLETED' && !project.cip && !project.committed)) && <button className="btn" disabled={run.isPending} onClick={() => go('close', 'Proyek ditutup')}>Tutup proyek</button>}
        {manage && ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS'].includes(status) && <button className="btn d" onClick={() => setAsk({ path: `${path}/cancel`, title: `Batalkan ${project.number}`, text: project.spent ? `Biaya ${rp(project.spent)} yang sudah keluar akan dicatat sebagai beban pemeliharaan.` : 'Proyek yang dibatalkan tidak bisa dibuka lagi.', action: 'Batalkan proyek', done: 'Proyek dibatalkan' })}>Batalkan</button>}
      </div>
    </div>
    {project.statusNote && <p className="note">{project.statusNote}</p>}
    {Boolean(run.error) && !action && <ErrorState error={run.error} />}

    {status === 'PENDING_APPROVAL' && can('project.approve') && (project.createdBy === user?.id ? <p className="note">Menunggu disetujui orang lain, karena Anda yang membuat proyek ini.</p>
      : <Decide path={`${path}/decide`} note={<p>Setujui proyek dengan anggaran <b>{rp(project.budgetTotal)}</b>{project.blockUnit && ` dan tutup unit ${project.unitNumber} sampai ${fd(project.plannedEnd, true)}`}?</p>} />)}
    {pending && can('project.approve') && pending.createdBy !== user?.id && <Decide path={`${path}/budget-changes/${pending.id}/decide`}
      note={<p>Perubahan anggaran dari {rp(pending.oldTotal)} menjadi <b>{rp(pending.newTotal)}</b>: {pending.reason}</p>} />}

    {action === 'edit' && options && <section className="rounded-panel border border-line p-4"><ProjectForm options={options} project={project} onDone={() => setAction(undefined)} /></section>}
    {action && action !== 'edit' && <section className="rounded-panel border border-line p-4"><ActionForm key={action} action={action} project={project} value={value} today={today} usefulLife={options?.assets.usefulLife} pending={run.isPending} error={run.error} go={go} /></section>}

    <div className="grid gap-3 sm:grid-cols-4">{([['Anggaran', project.budgetTotal], ['Sudah terpakai', project.spent], ['Sudah dipesan', project.committed], ['Sisa', left]] as const).map(([label, amount]) => <div key={label} className="rounded-panel border border-line p-3">
      <p className="text-sm text-muted">{label}</p><p className="text-lg font-bold tabular-nums" style={amount < 0 ? { color: 'var(--red)' } : undefined}>{rp(amount)}</p></div>)}</div>

    <Facts rows={[
      ['Lokasi', [project.unitNumber ? `Unit ${project.unitNumber}` : project.area, project.propertyName].filter(Boolean).join(', ')], ['Jenis', PROJECT_TYPES[project.type]], ['Biaya dicatat', TREATMENTS[project.treatment]], ['Dibiayai dari', FUNDS[project.fundedBy]], ['Ditanggung', project.chargeToOwner && 'Pemilik unit'],
      ['Rencana', `${fd(project.plannedStart, true)} – ${fd(project.plannedEnd, true)}`], ['Dikerjakan', project.actualStart && `${fd(project.actualStart, true)} – ${project.actualEnd ? fd(project.actualEnd, true) : 'sekarang'}`],
      ['Kontraktor', project.contractorName], ['Retensi', project.retentionPct > 0 && `${project.retentionPct}%, cair ${project.maintenanceDays} hari setelah selesai`], ['Unit ditutup', project.blockUnit && 'Ya, selama pengerjaan'],
      ['Progres', `${project.progressPct}%`], ['Dibuat', name(project.createdBy)], ['Disetujui', project.approvedBy && name(project.approvedBy)], ['Catatan', project.notes],
    ]} />

    <section><h3 className="mb-2 font-bold">Rincian anggaran</h3>
      <DataTable rows={project.budgetLines} columns={[{ label: 'Kelompok', render: (row) => BUDGET_CATEGORIES[row.category] }, { label: 'Rincian', render: (row) => row.description }, { label: 'Nilai', render: (row) => <Right>{rp(row.amount)}</Right> }]} />
      {project.changes.map((change) => <p key={change.id} className="mt-2 text-sm"><Chip color={CHANGE_COLORS[change.status]!}>{CHANGE_STATUS[change.status]}</Chip> {rp(change.oldTotal)} → {rp(change.newTotal)} · {change.reason} <span className="text-muted">({name(change.createdBy)}, {onDay(change.createdAt)})</span>{change.decisionNote && ` · ${change.decisionNote}`}</p>)}
    </section>

    {status !== 'DRAFT' && status !== 'PENDING_APPROVAL' && <section><h3 className="mb-2 font-bold">Biaya proyek</h3>
      <DataTable rows={project.costs.map((cost, index) => ({ ...cost, id: `${cost.sourceId}-${index}` }))} empty="Belum ada biaya. Catat lewat PO, tagihan vendor, kasbon, pengeluaran, atau barang gudang dengan memilih proyek ini." columns={[
        { label: 'Tanggal', render: (row) => fd(row.date, true) }, { label: 'Keterangan', render: (row) => <>{row.detail || row.memo}<p className="text-xs text-muted">{[SOURCE_TYPES[row.sourceType], row.detail && row.memo].filter(Boolean).join(' · ')}</p></> },
        { label: 'Nilai', render: (row) => <Right>{rp(row.amount)}</Right> },
      ]} /></section>}

    {project.orders.length > 0 && <section><h3 className="mb-2 font-bold">PO</h3><DataTable rows={project.orders} columns={[
      { label: 'PO', render: (row) => <b>{row.number}</b> }, { label: 'Vendor', render: (row) => row.vendorName }, { label: 'Nilai', render: (row) => <Right>{rp(row.total)}</Right> }, { label: 'Status', render: (row) => <Chip color={COLORS[row.status]!}>{ORDER_STATUS[row.status]}</Chip> }]} /></section>}
    {project.bills.length > 0 && <section><h3 className="mb-2 font-bold">Tagihan vendor</h3><DataTable rows={project.bills} columns={[
      { label: 'Tagihan', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{fd(row.billDate, true)}</p></> }, { label: 'Vendor', render: (row) => row.vendorName }, { label: 'Nilai', render: (row) => <Right>{rp(row.total)}</Right> },
      { label: 'Retensi', render: (row) => row.retentionAmount ? <><Right>{rp(row.retentionAmount - row.retentionPaid)}</Right><p className="text-xs text-muted">{row.retentionPaid >= row.retentionAmount ? 'sudah cair' : row.retentionDueDate && `cair ${fd(row.retentionDueDate, true)}`}</p></> : '—' },
      { label: 'Status', render: (row) => <Chip color={COLORS[row.status]!}>{BILL_STATUS[row.status]}</Chip> }]} /></section>}
    {project.advances.length > 0 && <section><h3 className="mb-2 font-bold">Uang muka vendor</h3><DataTable rows={project.advances} columns={[
      { label: 'Nomor', render: (row) => <b>{row.number}</b> }, { label: 'Vendor', render: (row) => row.vendorName }, { label: 'Tanggal', render: (row) => fd(row.paymentDate, true) }, { label: 'Nilai', render: (row) => <Right>{rp(row.amount)}</Right> }]} /></section>}
    {project.assets.length > 0 && <section><h3 className="mb-2 font-bold">Aset dari proyek ini</h3><DataTable rows={project.assets} columns={[
      { label: 'Aset', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{row.code}</p></> }, { label: 'Kategori', render: (row) => ASSET_CATEGORIES[row.category] }, { label: 'Nilai', render: (row) => <Right>{rp(row.purchasePrice)}</Right> }]} /></section>}
    {project.updates.length > 0 && <section><h3 className="mb-2 font-bold">Catatan progres</h3><ul className="space-y-2 text-sm">{project.updates.map((row) => <li key={row.id}><b className="tabular-nums">{row.progressPct}%</b> · {row.note}<p className="text-xs text-muted">{name(row.createdBy)} · {onDay(row.createdAt)}</p></li>)}</ul></section>}
    <Attachments ownerType="PROJECT" ownerId={project.id} />
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </div>;
}

function ActionForm({ action, project, value, today, usefulLife, pending, error, go }: {
  action: Action; project: ProjectDetail; value: number; today: string; usefulLife?: Record<string, number>; pending: boolean; error: unknown; go: (to: string, done: string, body?: object) => void;
}) {
  const [category, setCategory] = useState('RENOVATION');
  const vendors = useResource<{ id: string; name: string }[]>('/vendors/options', action === 'schedule');
  const submit = (form: FormData) => {
    if (action === 'progress') go('updates', 'Progres dicatat', { progressPct: NumberField(form, 'progressPct'), note: Text(form, 'note') });
    if (action === 'budget') go('budget-changes', 'Perubahan anggaran diajukan', { newTotal: NumberField(form, 'newTotal'), reason: Text(form, 'reason') });
    if (action === 'schedule') go('schedule', 'Jadwal proyek diperbarui', { plannedEnd: Text(form, 'plannedEnd'), contractorVendorId: Text(form, 'contractorVendorId') || null, retentionPct: NumberField(form, 'retentionPct') || 0, maintenanceDays: NumberField(form, 'maintenanceDays') || 0, reason: Text(form, 'reason') });
    if (action === 'complete') go('complete', 'Proyek selesai', { note: Text(form, 'note') || undefined });
    if (action === 'capitalize') go('capitalize', 'Biaya proyek sudah menjadi aset', { name: Text(form, 'name'), category, usefulLifeMonths: NumberField(form, 'usefulLifeMonths') || undefined, salvageValue: NumberField(form, 'salvageValue') || 0 });
  };
  const label = { edit: '', progress: 'Simpan progres', budget: 'Ajukan perubahan', schedule: 'Simpan jadwal', complete: 'Tandai selesai', capitalize: 'Jadikan aset' }[action];
  return <QueryState pending={action === 'schedule' && vendors.isPending} error={vendors.error}><Form onSubmit={submit} pending={pending} error={error} action={label}>
    {action === 'progress' && <><label>Progres (%)<input name="progressPct" type="number" required min={0} max={100} defaultValue={project.progressPct} /></label>
      <label>Catatan<input name="note" required minLength={3} maxLength={500} placeholder="Mis. Keramik lantai selesai dipasang" /></label></>}
    {action === 'budget' && <><label>Anggaran baru (Rp)<input name="newTotal" type="number" required min={1} defaultValue={project.budgetTotal} /></label>
      <label>Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. pipa lama ternyata bocor" /></label><p className="text-sm text-muted md:col-span-2">Berlaku setelah disetujui orang lain.</p></>}
    {action === 'schedule' && <><label>Rencana selesai<input name="plannedEnd" type="date" required defaultValue={project.plannedEnd} /></label>
      <label>Kontraktor<select name="contractorVendorId" defaultValue={project.contractorVendorId ?? ''}><option value="">Belum ada / dikerjakan sendiri</option>{vendors.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label>Retensi (%)<input name="retentionPct" type="number" min={0} max={50} step={0.01} defaultValue={project.retentionPct} /></label>
      <label>Masa pemeliharaan (hari)<input name="maintenanceDays" type="number" min={0} max={730} defaultValue={project.maintenanceDays} /></label>
      <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label></>}
    {action === 'complete' && <><label className="md:col-span-2">Catatan<input name="note" maxLength={300} placeholder="Mis. sudah diperiksa bersama kontraktor" /></label>
      <p className="text-sm text-muted md:col-span-2">{[project.blockUnit && `Unit ${project.unitNumber} masuk antrean dibersihkan dan bisa disewakan lagi.`, project.retentionPct > 0 && `Retensi bisa dicairkan ${project.maintenanceDays} hari lagi.`].filter(Boolean).join(' ') || 'Tanggal selesai dicatat hari ini.'}</p></>}
    {action === 'capitalize' && <><label className="md:col-span-2">Nama aset<input name="name" required minLength={2} maxLength={120} defaultValue={project.name} /></label>
      <label>Kategori<select value={category} onChange={(event) => setCategory(event.target.value)}>{Object.entries(ASSET_CATEGORIES).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
      <label>Umur pakai (bulan)<input key={category} name="usefulLifeMonths" type="number" min={1} max={600} defaultValue={usefulLife?.[category] ?? ''} placeholder="Bawaan kategori" /></label>
      <label>Nilai sisa (Rp)<input name="salvageValue" type="number" min={0} placeholder="0" /></label>
      <p className="text-sm text-muted md:col-span-2">Biaya <b>{rp(value)}</b> dicatat sebagai satu aset per {fd(today, true)}. Tagihan proyek yang datang belakangan otomatis menambah nilainya.</p></>}
  </Form></QueryState>;
}
