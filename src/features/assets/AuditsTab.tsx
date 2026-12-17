'use client';

import { useState } from 'react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePropertyPicker } from '@/features/building/usePropertyPicker';
import { CodeInput } from '@/features/security/QrCode';
import { when } from '@/features/security/labels';
import { AUDIT_COLORS, AUDIT_RESULTS, CONDITIONS } from './labels';
import type { AssetAudit, AuditItem, AuditRow } from './types';

/** Opname fisik: pindai label tiap aset, catat yang beda lokasi, sisanya tercatat tidak ditemukan saat opname ditutup. */
export function AuditsTab() {
  const { can } = useAuth();
  const toast = useToast();
  const picker = usePropertyPicker();
  const list = useList<AuditRow>('/asset-audits');
  const [openId, setOpenId] = useState<string>();
  const start = useWrite(async () => (await post<AssetAudit>('/asset-audits', { propertyId: picker.propertyId })).data, (audit) => { toast(`Hitung fisik ${audit.code} dimulai, ${audit.items.length} aset harus dicek`); setOpenId(audit.id); });
  return <div className="space-y-4">
    <Card title="Hitung fisik aset" actions={can('asset.check') && <div className="flex flex-wrap items-end gap-3">{(picker.properties.data?.length ?? 0) > 1 && picker.select}
      <button className="btn p" disabled={start.isPending || !picker.propertyId} onClick={() => start.mutate(undefined)}>Mulai hitung fisik</button></div>}>
      <p className="note mb-3">Berkeliling dan pindai label QR setiap aset. Aset yang pindah tempat dikoreksi lokasinya, dan yang tidak ketemu tercatat saat hitung fisik ditutup.</p>
      {Boolean(start.error) && <ErrorState error={start.error} />}
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={list.result.data?.data ?? []} empty="Belum pernah hitung fisik" columns={[
          { label: 'Hitung fisik', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{row.startedByName} · {when(row.startedAt)}</p></> },
          { label: 'Status', render: (row) => row.status === 'IN_PROGRESS' ? <Chip color="--blu">Berjalan</Chip> : <Chip color="--grn">Selesai</Chip> },
          { label: 'Dicek', render: (row) => `${row.total - row.pending - row.missing} / ${row.total}` },
          { label: 'Beda lokasi', render: (row) => row.misplaced || '—' },
          { label: 'Tidak ditemukan', render: (row) => row.missing ? <Chip color="--red">{row.missing} aset</Chip> : '—' },
          { label: 'Aksi', render: (row) => <button className={`btn s${row.status === 'IN_PROGRESS' ? ' p' : ''}`} onClick={() => setOpenId(row.id)}>{row.status === 'IN_PROGRESS' && can('asset.check') ? 'Lanjutkan' : 'Detail'}</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal wide open={!!openId} title="Hitung fisik aset" onClose={() => setOpenId(undefined)}>{openId && <AuditView id={openId} />}</Modal>
  </div>;
}

function AuditView({ id }: { id: string }) {
  const { can } = useAuth();
  const toast = useToast();
  const detail = useResource<AssetAudit>(`/asset-audits/${id}`);
  const [code, setCode] = useState<string>();
  const [moved, setMoved] = useState(false);
  const scan = useWrite((form: FormData) => post(`/asset-audits/${id}/scan`, { code, condition: Text(form, 'condition'), actualLocation: moved ? Text(form, 'actualLocation') : undefined, note: Text(form, 'note') || undefined }),
    () => { toast('Aset dicatat'); setCode(undefined); });
  const finish = useWrite((form: FormData) => post(`/asset-audits/${id}/finish`, { notes: Text(form, 'notes') || undefined }), () => toast('Hitung fisik selesai'));
  const audit = detail.data;
  const pick = (value: string) => { scan.reset(); setMoved(false); setCode(value.toUpperCase()); };
  const running = audit?.status === 'IN_PROGRESS' && can('asset.check');
  const pending = audit?.items.filter((item) => item.result === 'PENDING').length ?? 0;
  const current = audit?.items.find((item) => item.asset.code === code);

  return <QueryState pending={detail.isPending} error={detail.error}>{audit && <div className="space-y-4">
    <p className="text-sm"><b>{audit.code}</b> · {audit.startedByName} · {when(audit.startedAt)}{audit.finishedAt && ` – ${when(audit.finishedAt)}`} · {audit.items.length - pending} dari {audit.items.length} aset sudah dicek</p>
    {running && !code && <CodeInput label="Label aset" placeholder="Pindai QR atau ketik nomor aset" onCode={pick} />}
    {running && code && <section className="rounded-panel border border-line p-4">
      <h3 className="mb-3 font-bold">{current ? `${current.asset.name} · ${current.asset.code}` : `Kode ${code}`}</h3>
      {current && <p className="mb-3 text-sm text-muted">Seharusnya di {current.expectedLocation}</p>}
      <Form onSubmit={(form) => scan.mutate(form)} pending={scan.isPending} error={scan.error} action="Catat aset">
        <label>Kondisi<select name="condition" defaultValue={current?.condition ?? 'GOOD'}>{Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Lokasi<select value={moved ? '1' : ''} onChange={(event) => setMoved(event.target.value === '1')}><option value="">Sesuai daftar</option><option value="1">Ditemukan di tempat lain</option></select></label>
        {moved && <label>Ditemukan di<input name="actualLocation" required minLength={2} maxLength={150} /></label>}
        <label>Catatan<input name="note" maxLength={300} /></label>
      </Form>
      <button className="btn mt-3" onClick={() => setCode(undefined)}>Batal</button>
    </section>}
    <DataTable<AuditItem> rows={audit.items} columns={[
      { label: 'Aset', render: (row) => <><b>{row.asset.name}</b><p className="text-xs text-muted">{row.asset.code}</p></> },
      { label: 'Lokasi', render: (row) => <>{row.expectedLocation}{row.actualLocation && <p className="text-xs">ditemukan di <b>{row.actualLocation}</b></p>}</> },
      { label: 'Hasil', render: (row) => <Chip color={AUDIT_COLORS[row.result]}>{AUDIT_RESULTS[row.result]}</Chip> },
      { label: 'Kondisi', render: (row) => row.condition ? <>{CONDITIONS[row.condition]}{row.note && <p className="text-xs text-muted">{row.note}</p>}</> : '—' },
      { label: 'Dicek', render: (row) => row.checkedAt ? <>{when(row.checkedAt)}<p className="text-xs text-muted">{row.checkedByName}</p></> : running ? <button className="btn s" onClick={() => pick(row.asset.code)}>Catat</button> : '—' },
    ]} />
    {audit.notes && <p className="note">Catatan: {audit.notes}</p>}
    {running && <div className="border-t pt-4"><Form onSubmit={(form) => finish.mutate(form)} pending={finish.isPending} error={finish.error} action="Tutup hitung fisik">
      <label className="md:col-span-2">Catatan{pending > 0 && ` (wajib: ${pending} aset belum dicek dan akan tercatat tidak ditemukan)`}<input name="notes" maxLength={500} required={pending > 0} /></label>
    </Form></div>}
  </div>}</QueryState>;
}
