'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Attachments } from '@/components/Attachments';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { Facts, ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { monthName } from '@/features/accounting/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { todayIn } from '@/lib/period';
import { AgreementForm, type Draft } from './AgreementForm';
import { AGREEMENT_COLORS, AGREEMENT_STATUS, DEDUCTIBLES, SCHEMES, shareText, STATEMENT_COLORS, STATEMENT_STATUS, type Agreement, type AgreementDetail } from './shared';

type Missing = { unitId: string; unitNumber: string; propertyName: string; ownerId: string; ownerName: string; since: string };

export function AgreementsTab() {
  const { can } = useAuth();
  const manage = can('owner.share.manage');
  const filters = useFilters({}, 'scheme');
  const list = useList<Agreement>(`/owner-agreements?${filters.params}`);
  const missing = useResource<Missing[]>('/owner-agreements/missing');
  const [draft, setDraft] = useState<Draft>();
  const [open, setOpen] = useState<string>();
  return <div className="space-y-4">
    {Boolean(missing.data?.length) && <Card title={`${missing.data!.length} unit belum punya perjanjian`} subtitle="Unit ini milik orang lain dan sedang disewakan. Sampai perjanjiannya dibuat, semua pendapatannya dihitung milik operator.">
      <DataTable rows={missing.data!.map((row) => ({ ...row, id: row.unitId }))} columns={[
        { label: 'Unit', render: (row) => <><b>{row.unitNumber}</b><p className="text-xs text-muted">{row.propertyName}</p></> },
        { label: 'Pemilik', render: (row) => <>{row.ownerName}<p className="text-xs text-muted">sejak {fd(row.since, true)}</p></> },
        { label: 'Aksi', render: (row) => manage && <button className="btn s" onClick={() => setDraft({ unitId: row.unitId, ownerId: row.ownerId, unitNumber: row.unitNumber, ownerName: row.ownerName, since: row.since })}>Buat perjanjian</button> },
      ]} />
    </Card>}
    <Card title="Perjanjian dengan pemilik" actions={manage && <button className="btn p" onClick={() => setDraft({})}><Plus size={17} aria-hidden />Buat perjanjian</button>}>
      <ListFilters filters={filters} search="Nomor, unit, atau pemilik" status={AGREEMENT_STATUS} period={false} />
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum ada perjanjian" columns={[
          { label: 'Unit', render: (row) => <><button type="button" className="text-left font-bold underline-offset-2 hover:underline" onClick={() => setOpen(row.id)}>{row.unitNumber}</button><p className="text-xs text-muted">{row.number}</p></> },
          { label: 'Pemilik', render: (row) => row.ownerName },
          { label: 'Ketentuan', render: (row) => <>{shareText(row)}<p className="text-xs text-muted">{SCHEMES[row.scheme]}</p></> },
          { label: 'Masa berlaku', render: (row) => `${fd(row.startDate, true)} – ${row.endDate ? fd(row.endDate, true) : 'seterusnya'}` },
          { label: 'Status', render: (row) => <Chip color={AGREEMENT_COLORS[row.status]!}>{AGREEMENT_STATUS[row.status]}</Chip> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setOpen(row.id)}>Detail</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal open={!!draft} wide title="Buat perjanjian bagi hasil" onClose={() => setDraft(undefined)}>{draft && <AgreementForm draft={draft} onDone={(id) => { setDraft(undefined); setOpen(id); }} />}</Modal>
    {open && <AgreementDialog key={open} id={open} onOpen={setOpen} onClose={() => setOpen(undefined)} />}
  </div>;
}

function AgreementDialog({ id, onOpen, onClose }: { id: string; onOpen: (id: string) => void; onClose: () => void }) {
  const { user, can } = useAuth();
  const toast = useToast();
  const detail = useResource<AgreementDetail>(`/owner-agreements/${id}`);
  const [mode, setMode] = useState<'edit' | 'end'>();
  const [ask, setAsk] = useState<Ask>();
  const today = todayIn(user?.company?.timezone);
  const activate = useWrite(() => post(`/owner-agreements/${id}/activate`), () => toast('Perjanjian berlaku'));
  const renew = useWrite(() => post<{ id: string; number: string }>(`/owner-agreements/${id}/renew`), ({ data }) => { toast(`Draf perpanjangan ${data.number} dibuat`); onOpen(data.id); });
  const end = useWrite((form: FormData) => post(`/owner-agreements/${id}/end`, { endDate: Text(form, 'endDate'), reason: Text(form, 'reason') }), () => { toast('Tanggal berakhir disimpan'); setMode(undefined); });
  const row = detail.data;
  const manage = can('owner.share.manage');
  return <Modal open wide title={row ? `${row.number} · unit ${row.unitNumber}` : 'Perjanjian'} onClose={onClose}>
    <QueryState pending={detail.isPending} error={detail.error}>{row && (mode === 'edit' ? <AgreementForm agreement={row} draft={{ unitId: row.unitId, ownerId: row.ownerId, unitNumber: row.unitNumber, ownerName: row.ownerName }} onDone={() => setMode(undefined)} /> : <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2"><Chip color={AGREEMENT_COLORS[row.status]!}>{AGREEMENT_STATUS[row.status]}</Chip>
        <div className="ml-auto flex flex-wrap gap-2">
          {row.status === 'DRAFT' && <>
            {can('owner.share.approve') && <button className="btn p" disabled={activate.isPending} onClick={() => activate.mutate(undefined)}>Aktifkan</button>}
            {manage && <><button className="btn" onClick={() => setMode('edit')}>Ubah</button><button className="btn d" onClick={() => setAsk({ path: `/owner-agreements/${id}/end`, title: `Buang draf ${row.number}`, text: 'Draf ini tidak bisa dipakai lagi.', action: 'Buang draf', done: 'Draf dibuang' })}>Buang draf</button></>}</>}
          {manage && ['ACTIVE', 'ENDED'].includes(row.status) && row.endDate && <button className="btn" disabled={renew.isPending} onClick={() => renew.mutate(undefined)}>Perpanjang</button>}
          {manage && row.status === 'ACTIVE' && <button className="btn d" aria-expanded={mode === 'end'} onClick={() => { end.reset(); setMode(mode === 'end' ? undefined : 'end'); }}>Akhiri</button>}
        </div></div>
      {row.status === 'DRAFT' && !can('owner.share.approve') && <p className="note">Menunggu diaktifkan oleh pemberi persetujuan.</p>}
      {Boolean(activate.error ?? renew.error) && <ErrorState error={activate.error ?? renew.error} />}
      {mode === 'end' && <section className="rounded-panel border border-line p-4"><Form onSubmit={(form) => end.mutate(form)} pending={end.isPending} error={end.error} action="Akhiri perjanjian">
        <label>Hari terakhir berlaku<input name="endDate" type="date" required min={row.startDate} max={row.endDate ?? undefined} defaultValue={row.endDate && row.endDate < today ? row.endDate : today} /></label>
        <label>Alasan<input name="reason" required minLength={3} maxLength={300} placeholder="Mis. unit dijual" /></label>
        <p className="text-sm text-muted md:col-span-2">Laporan terakhir dihitung sampai tanggal ini. Kalau hasilnya kurang, kekurangannya ditagihkan ke pemilik.</p>
      </Form></section>}
      <Facts rows={[
        ['Pemilik', row.ownerName], ['Masa berlaku', `${fd(row.startDate, true)} – ${row.endDate ? fd(row.endDate, true) : 'seterusnya'}`], ['Skema', SCHEMES[row.scheme]], ['Bagian', shareText(row)],
        ['Jaminan minimum', row.minGuaranteeMonthly > 0 && `${rp(row.minGuaranteeMonthly)} / bulan`], ['Dihitung dari', row.scheme !== 'FIXED_RENT' && (row.revenueBase === 'RENT_ONLY' ? 'Uang sewa' : 'Uang sewa dan biaya tambahan')],
        ['Biaya yang dipotong', ['REVENUE_SHARE_NET', 'MANAGEMENT_FEE'].includes(row.scheme) && (row.deductibles.map((key) => DEDUCTIBLES[key]).join(', ') || 'Tidak ada')],
        ['Iuran gedung dibayar', row.iplPaidBy === 'OWNER' ? `Pemilik${row.offsetBuildingBills ? ', dipotong dari bagi hasil' : ''}` : 'Operator'], ['Pemilik memakai sendiri', row.ownerUseNightsPerYear === null ? 'Tidak dibatasi' : `Maks. ${row.ownerUseNightsPerYear} malam per tahun`],
        ['Rekening', [row.payoutBankName, row.payoutAccount, row.payoutHolder && `a.n. ${row.payoutHolder}`].filter(Boolean).join(' ')], ['PPh dipotong', row.whtName], ['Dibuat', row.createdByName], ['Diaktifkan', row.approvedByName], ['Alasan berakhir', row.endReason], ['Catatan', row.notes],
      ]} />
      {row.statements.length > 0 && <section><h3 className="mb-2 font-bold">Laporan bulanan</h3><DataTable rows={row.statements} columns={[
        { label: 'Bulan', render: (item) => <><b>{monthName(item.period)}</b><p className="text-xs text-muted">{item.number}</p></> }, { label: 'Diterima pemilik', render: (item) => <span className="tabular-nums">{rp(item.netPayable)}</span> },
        { label: 'Status', render: (item) => <Chip color={STATEMENT_COLORS[item.status]!}>{STATEMENT_STATUS[item.status]}</Chip> }]} /></section>}
      <Attachments ownerType="OWNER_AGREEMENT" ownerId={id} />
    </div>)}</QueryState>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </Modal>;
}
