'use client';

import { Modal, useToast } from '@/components/ui';
import { Form, Text, useWrite } from '@/components/Workspace';
import { uploadAttachment } from '@/components/Attachments';
import { post } from '@/lib/api';
import type { Guest } from './types';

/** Tambah penyewa tanpa meninggalkan form booking. Dokumen identitas opsional. */
export function QuickGuestDialog({ name, onClose, onCreated }: { name?: string; onClose: () => void; onCreated: (guest: Guest) => void }) {
  const toast = useToast();
  const save = useWrite(async (form: FormData) => {
    const { data } = await post<Guest & { duplicatePhone?: boolean }>('/guests', {
      fullName: Text(form, 'fullName'), phone: Text(form, 'phone'), email: Text(form, 'email') || null, address: Text(form, 'address'),
    });
    const file = form.get('idFile');
    if (!(file instanceof File) || !file.size) return { guest: data };
    // Penyewa sudah tersimpan; dokumen yang gagal bisa diunggah ulang dari kartu Penyewa.
    try { await uploadAttachment({ ownerType: 'GUEST', ownerId: data.id }, Text(form, 'idType'), file); return { guest: data }; }
    catch (error) { return { guest: data, uploadError: (error as Error).message }; }
  }, ({ guest, uploadError }: { guest: Guest & { duplicatePhone?: boolean }; uploadError?: string }) => {
    onCreated(guest);
    toast(uploadError ? `Penyewa tersimpan, tetapi dokumen gagal diunggah (${uploadError}). Unggah ulang di kartu Penyewa.`
      : guest.duplicatePhone ? 'Penyewa tersimpan. Nomor telepon ini juga dipakai penyewa lain.' : 'Penyewa tersimpan', !!uploadError);
  });
  return <Modal open title="Penyewa baru" onClose={onClose}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan dan pilih">
      <label>Nama lengkap<input name="fullName" minLength={2} maxLength={120} required autoFocus defaultValue={name} /></label>
      <label>Telepon<input name="phone" type="tel" minLength={5} maxLength={30} required /></label>
      <label>Email (opsional)<input name="email" type="email" /></label>
      <label>Alamat (opsional)<input name="address" maxLength={300} /></label>
      <label>Jenis identitas<select name="idType"><option value="KTP">KTP</option><option value="PASSPORT">Paspor</option><option value="SIM">SIM</option></select></label>
      <label>Foto identitas (opsional)<input name="idFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
    </Form>
  </Modal>;
}
