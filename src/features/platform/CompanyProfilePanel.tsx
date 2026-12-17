'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { patch, post } from '../../lib/api';
import { Chip, ErrorState, useToast } from '../../components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '../../components/Workspace';
import type { CompanyRow } from './types';

const TIMEZONES = [['Asia/Jakarta', 'WIB (Asia/Jakarta)'], ['Asia/Makassar', 'WITA (Asia/Makassar)'], ['Asia/Jayapura', 'WIT (Asia/Jayapura)']];

/** Form ubah profil company. Kode tidak dapat diubah. */
export function CompanyEditForm({ company: c, onDone }: { company: CompanyRow; onDone: () => void }) {
  const toast = useToast();
  const save = useWrite((form: FormData) => patch(`/platform/companies/${c.id}`, {
    name: Text(form, 'name'), businessType: Text(form, 'businessType'), picName: Text(form, 'picName'),
    email: Text(form, 'email'), phone: Text(form, 'phone'), address: Text(form, 'address'), timezone: Text(form, 'timezone'),
  }), () => { toast('Data perusahaan diperbarui'); onDone(); });
  const zones = TIMEZONES.some(([tz]) => tz === c.timezone) ? TIMEZONES : [[c.timezone, c.timezone], ...TIMEZONES];
  return (
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan perubahan">
      <label>Nama perusahaan<input name="name" required minLength={3} maxLength={120} defaultValue={c.name} /></label>
      <label>Kode<input value={c.code} disabled /></label>
      <label>Jenis usaha<input name="businessType" required minLength={2} maxLength={60} defaultValue={c.businessType} /></label>
      <label>Zona waktu<select name="timezone" defaultValue={c.timezone}>{zones.map(([tz, label]) => <option key={tz} value={tz}>{label}</option>)}</select></label>
      <label>PIC<input name="picName" maxLength={120} defaultValue={c.picName ?? ''} /></label>
      <label>Telepon<input name="phone" type="tel" maxLength={30} defaultValue={c.phone ?? ''} /></label>
      <label>Email perusahaan<input name="email" type="email" defaultValue={c.email ?? ''} /></label>
      <label className="md:col-span-2">Alamat<textarea name="address" maxLength={300} defaultValue={c.address ?? ''} /></label>
    </Form>
  );
}

type Admin = { id: string; name: string; email: string; isActive: boolean; lastLoginAt: string | null; locked: boolean };

/** Daftar admin tenant + reset password sementara (ditampilkan sekali). */
export function CompanyAdminsPanel({ company }: { company: CompanyRow }) {
  const admins = useResource<Admin[]>(`/platform/companies/${company.id}/admins`);
  const [target, setTarget] = useState<Admin>();
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<{ email: string; tempPassword: string }>();
  const reset = useWrite(() => post<{ email: string; tempPassword: string }>(`/platform/companies/${company.id}/reset-admin`, { userId: target!.id, reason: reason || undefined }),
    (r) => { setResult(r.data); setTarget(undefined); setReason(''); });

  return (
    <section className="space-y-3">
      <h3>Admin tenant</h3>
      {result && <div className="rcpt"><b>Password {result.email} sudah direset.</b><dl><dt>Password sementara</dt><dd><code>{result.tempPassword}</code></dd></dl>
        <p className="note">Password hanya ditampilkan sekali. Sampaikan ke admin lewat kanal yang aman; semua sesi lamanya sudah dicabut.</p></div>}
      <QueryState pending={admins.isPending} error={admins.error}>
        <DataTable rows={admins.data ?? []} empty="Belum ada admin" columns={[
          { label: 'Admin', render: (u) => <><b>{u.name}</b><div className="sub">{u.email}</div></> },
          { label: 'Login terakhir', render: (u) => u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—' },
          { label: 'Status', render: (u) => !u.isActive ? <Chip color="--gry">Nonaktif</Chip> : u.locked ? <Chip color="--red">Terkunci</Chip> : <Chip color="--grn">Aktif</Chip> },
          { label: 'Aksi', render: (u) => <button className="btn s" onClick={() => { reset.reset(); setResult(undefined); setTarget(u); }}><KeyRound size={14} />Reset password</button> },
        ]} />
      </QueryState>
      {target && <div className="space-y-2 rounded-panel border border-line p-4">
        <p>Buat password sementara untuk <b>{target.email}</b>? Password lama tidak berlaku lagi dan akun yang terkunci akan dibuka.</p>
        <label>Alasan (audit log)<input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: admin lupa password" /></label>
        {reset.error && <ErrorState error={reset.error} />}
        <div className="flex gap-2">
          <button className="btn" onClick={() => setTarget(undefined)}>Batal</button>
          <button className="btn d" aria-busy={reset.isPending} disabled={reset.isPending} onClick={() => reset.mutate(undefined)}>{reset.isPending ? 'Memproses…' : 'Reset password'}</button>
        </div>
      </div>}
    </section>
  );
}
