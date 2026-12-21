'use client';

import { useState } from 'react';
import { Copy, Printer, Smartphone } from 'lucide-react';
import { whatsappNumber, whatsappUrl } from '@/components/PhoneLink';
import { Chip, ErrorState, useToast } from '@/components/ui';
import { Form, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePrint } from '@/features/print/usePrint';

type Invitation = { id: string; email: string; expiresAt: string; acceptedAt: string | null; revokedAt: string | null; createdAt: string };
type Invited = { linked: boolean; code: string | null; email: string; name: string; expiresAt: string | null };
const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

/** Kode aktivasi untuk printer thermal 80mm, sama dengan struk di HP (mobile slips.dart). */
function InviteSlip({ made, company, unit }: { made: Invited; company: string; unit?: string }) {
  return <article className="doc thermal">
    <p className="center"><b>{company}</b></p>
    <p className="center">AKUN APLIKASI PENGHUNI</p>
    <hr />
    <div className="row"><span>Nama</span><span>{made.name}</span></div>
    {unit && <div className="row"><span>Unit</span><span>{unit}</span></div>}
    <div className="row"><span>Email</span><span>{made.email}</span></div>
    <hr />
    <p className="center">KODE AKTIVASI</p>
    <p className="center" style={{ fontSize: '14pt', letterSpacing: '1pt' }}><b>{made.code}</b></p>
    <hr />
    <p>1. Buka aplikasi MKASIR Living</p>
    <p>2. Pilih &quot;Aktivasi akun&quot;</p>
    <p>3. Masukkan kode di atas</p>
    <p>4. Buat kata sandi</p>
    <hr />
    <p className="center">Berlaku sampai {when(made.expiresAt!)}</p>
    <p className="center">Sekali pakai. Jangan berikan ke orang lain.</p>
  </article>;
}

/** Akun aplikasi Penghuni untuk satu penyewa atau satu pemilik: buat kode aktivasi, lihat statusnya, atau cabut. */
export function AppAccess({ person, name, email, phone, unit }: { person: { guestId: string } | { ownerId: string }; name: string; email?: string | null; phone?: string | null; unit?: string }) {
  const toast = useToast();
  const { user } = useAuth();
  const { print, printing, portal } = usePrint();
  const list = useResource<Invitation[]>(`/resident-invitations?${new URLSearchParams(person)}`);
  const [inviting, setInviting] = useState(false);
  // Kode hanya dikirim server sekali, saat dibuat.
  const [made, setMade] = useState<Invited>();
  const invite = useWrite((form: FormData) => post<Invited>('/resident-invitations', { ...person, email: Text(form, 'email') || undefined }), ({ data }) => {
    setMade(data); setInviting(false);
    if (data.linked) toast(`Unit ini dihubungkan ke akun ${data.email}`);
  });
  const revoke = useWrite((id: string) => post(`/resident-invitations/${id}/revoke`), () => { toast('Kode dicabut'); setMade(undefined); });
  const active = list.data?.find((row) => row.acceptedAt);
  const waiting = list.data?.find((row) => !row.acceptedAt && !row.revokedAt && new Date(row.expiresAt) > new Date());
  const message = made?.code ? `Halo ${name}, ini kode aktivasi aplikasi Penghuni: ${made.code}. Buka aplikasi MKASIR Living, pilih Aktivasi akun, lalu masukkan kode ini. Berlaku sampai ${when(made.expiresAt!)}.` : '';
  const whatsapp = whatsappNumber(phone) ?? '';

  return <section>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h3>Aplikasi Penghuni</h3>
      {list.data && !active && !inviting && <button className="btn s" onClick={() => { invite.reset(); setInviting(true); }}><Smartphone size={15} aria-hidden />{waiting ? 'Buat kode baru' : 'Undang ke aplikasi'}</button>}
    </div>
    {Boolean(list.error ?? revoke.error) && <ErrorState error={list.error ?? revoke.error} />}
    {made?.code ? <div className="rcpt space-y-2">
      <p>Kode aktivasi untuk <b>{made.email}</b></p>
      <p className="text-xl font-bold tracking-widest">{made.code}</p>
      <p className="text-sm text-muted">Cetak atau salin sekarang, kode tidak ditampilkan lagi. Berlaku sampai {when(made.expiresAt!)}.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn s p" disabled={printing} onClick={() => print(<InviteSlip made={made} company={user?.company?.name ?? ''} unit={unit} />, 'THERMAL', `Undangan aplikasi ${made.name}`)}><Printer size={14} aria-hidden />Cetak kode</button>
        <button className="btn s" onClick={() => { void navigator.clipboard.writeText(message).then(() => toast('Pesan undangan disalin'), () => toast('Tidak bisa menyalin. Salin kodenya manual.', true)); }}><Copy size={14} aria-hidden />Salin pesan</button>
        <a className="btn s" target="_blank" rel="noopener noreferrer" href={whatsappUrl(whatsapp, message)}>Kirim WhatsApp</a>
      </div>
    </div>
      : active ? <p className="text-sm"><Chip color="--grn">Sudah aktif</Chip> {active.email} · sejak {when(active.acceptedAt!)}</p>
        : waiting ? <div className="flex flex-wrap items-center gap-2 text-sm"><Chip color="--amb">Menunggu diaktifkan</Chip> {waiting.email} · berlaku sampai {when(waiting.expiresAt)}
          <button className="btn s d" disabled={revoke.isPending} onClick={() => { if (confirm('Cabut kode ini? Penghuni tidak bisa memakainya lagi.')) revoke.mutate(waiting.id); }}>Cabut</button></div>
          : list.data && !inviting && <p className="note">Belum punya akun aplikasi. Dari aplikasi, penghuni bisa mengundang tamu, melapor, booking fasilitas, dan mengirim bukti bayar.</p>}
    {inviting && <div className="rcpt mt-2"><Form onSubmit={(form) => invite.mutate(form)} pending={invite.isPending} error={invite.error} action="Buat kode aktivasi">
      <label className="md:col-span-2">Email untuk masuk aplikasi<input name="email" type="email" required maxLength={160} defaultValue={waiting?.email ?? email ?? ''} /></label>
      {waiting && <p className="note md:col-span-2">Kode sebelumnya langsung tidak berlaku.</p>}
    </Form></div>}
    {portal}
  </section>;
}
