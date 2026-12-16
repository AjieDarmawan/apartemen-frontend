'use client';

import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Pencil, Plus } from 'lucide-react';
import { get, post } from '../../lib/api';
import { COMPANY_STATUS, fd, rp } from '../../lib/format';
import { Card, Chip, ErrorState, Loading, Modal, PageHeader, useToast } from '../../components/ui';
import { CompanyAdminsPanel, CompanyEditForm } from './CompanyProfilePanel';
import { SubscriptionPanel } from './SubscriptionPanel';
import type { CompanyRow, Plan } from './types';

export function CompaniesPage({ usageView = false }: { usageView?: boolean }) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [st, setSt] = useState('');
  const [selId, setSelId] = useState<string>();
  const [creating, setCreating] = useState(false);
  const list = useQuery({ queryKey: ['companies'], queryFn: () => get<CompanyRow[]>('/platform/companies').then((r) => r.data) });
  // dialog selalu membaca data terbaru dari daftar (setelah edit / ganti paket)
  const sel = list.data?.find((c) => c.id === selId) ?? null;
  const rows = (list.data ?? []).filter((c) => (!st || c.status === st) && (!q || `${c.name} ${c.code}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <PageHeader title={usageView ? 'Usage monitoring' : 'Company / tenant management'}
        subtitle={usageView ? 'Hanya metrik penggunaan — TIP tidak melihat identitas penghuni atau transaksi tenant' : 'Data tiap perusahaan terisolasi (company_id + Row-Level Security)'}
        actions={!usageView && <button className="btn p" onClick={() => setCreating(true)}><Plus size={16} />Tenant baru</button>} />
      {usageView && <div className="alert" style={{ ['--c' as string]: 'var(--blu)' }}><Lock size={18} className="ic" /><div>Akses support ke data tenant harus diminta, disetujui tenant administrator, dibatasi waktu, dan tercatat di audit log.</div></div>}
      <div className="filters">
        <input id="cq" placeholder="Cari nama atau kode" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari perusahaan" />
        <select id="cs" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Status"><option value="">Semua status</option>{Object.entries(COMPANY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      </div>
      <Card>
        {list.isLoading && <Loading />}{list.error && <ErrorState error={list.error} />}
        {list.data && <div className="scroll"><table className="stack"><thead><tr>
          <th>Perusahaan</th><th>Kode</th><th>Paket</th>{usageView ? <><th>Unit / kuota</th><th>User</th><th>Login terakhir</th></> : <><th>Unit</th><th>Berakhir</th></>}<th>Status</th>{!usageView && <th />}
        </tr></thead><tbody>
          {rows.map((c) => {
            const s = COMPANY_STATUS[c.status]!;
            const quota = c.subscription?.unitQuota;
            return (
              <tr key={c.id}>
                <td><b>{c.name}</b>{c.picName && <div className="sub">PIC {c.picName}</div>}</td><td>{c.code}</td><td>{c.subscription?.plan ?? '—'}</td>
                {usageView ? <>
                  <td style={{ minWidth: 160 }}><div className="bar"><i style={{ width: `${quota ? Math.min(100, (c.usage.units / quota) * 100) : 0}%` }} /></div><span className="sub">{c.usage.units}/{quota ?? 'custom'} unit</span></td>
                  <td>{c.usage.users}/{c.subscription?.userQuota ?? '∞'}</td>
                  <td>{c.usage.lastLoginAt ? new Date(c.usage.lastLoginAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
                </> : <><td>{c.usage.units}/{quota ?? 'custom'}</td><td>{c.subscription ? fd(c.subscription.endsAt, true) : '—'}</td></>}
                <td><Chip color={s.color}>{s.label}</Chip></td>
                {!usageView && <td><button className="btn s" onClick={() => setSelId(c.id)}>Kelola</button></td>}
              </tr>
            );
          })}
        </tbody></table></div>}
      </Card>
      <CompanyDialog key={selId} company={sel} onClose={() => setSelId(undefined)} />
      <CreateCompanyDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

function CompanyDialog({ company: c, onClose }: { company: CompanyRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(false);
  const m = useMutation({
    mutationFn: (status: string) => post(`/platform/companies/${c!.id}/status`, { status, reason: reason || undefined }),
    onSuccess: () => { toast('Status perusahaan diperbarui'); qc.invalidateQueries({ queryKey: ['companies'] }); qc.invalidateQueries({ queryKey: ['platform-dash'] }); onClose(); },
    onError: (e) => toast(e.message, true),
  });
  const actions = c ? ({ TRIAL: ['ACTIVE', 'SUSPENDED'], ACTIVE: ['SUSPENDED', 'INACTIVE'], SUSPENDED: ['ACTIVE', 'INACTIVE'], INACTIVE: ['ACTIVE'] } as const)[c.status] : [];
  const LBL = { ACTIVE: 'Aktifkan', SUSPENDED: 'Suspend', INACTIVE: 'Nonaktifkan' } as const;
  return (
    <Modal open={!!c} wide onClose={onClose} title={c ? <>{c.name} <Chip color={COMPANY_STATUS[c.status]!.color}>{COMPANY_STATUS[c.status]!.label}</Chip></> : ''}
      footer={c && <>{actions.map((a) => <button key={a} className={`btn${a === 'ACTIVE' ? ' p' : ' d'}`} disabled={m.isPending} onClick={() => m.mutate(a)}>{LBL[a]}</button>)}</>}>
      {c && <>
        <div className="flex items-center justify-between gap-2"><h3>Profil perusahaan</h3>
          <button className="btn s" onClick={() => setEditing(!editing)}>{editing ? 'Batal ubah' : <><Pencil size={14} />Ubah data</>}</button></div>
        {editing ? <CompanyEditForm company={c} onDone={() => setEditing(false)} /> : <div className="grid g2">
          <div className="rcpt"><dl><dt>Kode</dt><dd>{c.code}</dd><dt>Jenis usaha</dt><dd>{c.businessType}</dd><dt>PIC</dt><dd>{c.picName ?? '—'}</dd><dt>Telepon</dt><dd>{c.phone ?? '—'}</dd><dt>Email</dt><dd>{c.email ?? '—'}</dd><dt>Alamat</dt><dd>{c.address ?? '—'}</dd><dt>Zona waktu</dt><dd>{c.timezone}</dd></dl></div>
          <div className="rcpt"><dl>
            <dt>Paket</dt><dd>{c.subscription ? `${c.subscription.plan} · ${rp(c.subscription.priceMonthly)}/bln` : '—'}</dd>
            <dt>Penggunaan</dt><dd>{c.usage.properties} properti · {c.usage.units} unit · {c.usage.users} user</dd>
          </dl></div>
        </div>}
        <SubscriptionPanel company={c} />
        <CompanyAdminsPanel company={c} />
        <h3>Status perusahaan</h3>
        <label>Alasan perubahan status (tercatat di audit log)<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: tagihan lewat jatuh tempo" /></label>
        <div className="alert" style={{ ['--c' as string]: 'var(--blu)' }}><Lock size={18} className="ic" /><div>Suspend/nonaktif langsung mencabut sesi semua user perusahaan ini. Detail penghuni & transaksi tidak ditampilkan untuk TIP.</div></div>
      </>}
    </Modal>
  );
}

function CreateCompanyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const plans = useQuery({ queryKey: ['plans'], queryFn: () => get<Plan[]>('/platform/plans').then((r) => r.data), enabled: open });
  const [result, setResult] = useState<{ code: string; tempPassword?: string; email: string } | null>(null);
  const m = useMutation({
    mutationFn: (b: Record<string, unknown>) => post<{ id: string; code: string; tempPassword?: string }>('/platform/companies', b),
    onSuccess: (r, b) => { qc.invalidateQueries({ queryKey: ['companies'] }); qc.invalidateQueries({ queryKey: ['platform-dash'] }); setResult({ ...r.data, email: String(b.adminEmail) }); toast('Tenant dibuat'); },
    onError: (e) => toast(e.message, true),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    m.mutate({ ...f, trial: f.trial === 'trial', email: f.email || undefined });
  };
  const close = () => { setResult(null); onClose(); };
  return (
    <Modal open={open} onClose={close} title="Tenant baru" footer={result ? <button className="btn p" onClick={close}>Selesai</button> : <><button className="btn" onClick={close}>Batal</button><button className="btn p" form="newco" disabled={m.isPending}>Buat tenant</button></>}>
      {result ? (
        <div className="rcpt"><b>Tenant {result.code} dibuat.</b><dl><dt>Login admin</dt><dd>{result.email}</dd><dt>Password sementara</dt><dd><code>{result.tempPassword}</code></dd></dl>
          <p className="note">Password hanya ditampilkan sekali. Email undangan otomatis hadir di M4.</p></div>
      ) : (
        <form id="newco" className="form" onSubmit={submit}>
          <label>Nama perusahaan<input name="name" required minLength={3} /></label>
          <label>Kode (2–8 huruf/angka)<input name="code" required pattern="[A-Za-z0-9]{2,8}" style={{ textTransform: 'uppercase' }} /></label>
          <label>PIC<input name="picName" /></label>
          <label>Email perusahaan<input name="email" type="email" /></label>
          <label>Paket<select name="planName" required>{plans.data?.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.name}>{p.name}{p.unitQuota ? ` · ${p.unitQuota} unit` : ''}</option>)}</select></label>
          <label>Mulai<select name="trial" defaultValue="trial"><option value="trial">Trial 14 hari</option><option value="active">Langsung aktif</option></select></label>
          <label>Nama admin tenant<input name="adminName" required /></label>
          <label>Email admin tenant<input name="adminEmail" type="email" required /></label>
        </form>
      )}
    </Modal>
  );
}
