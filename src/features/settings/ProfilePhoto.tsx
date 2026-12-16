'use client';

import { useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { Modal, useToast } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { initials } from '@/lib/format';

export function ProfileAvatar({ name, photo }: { name: string; photo?: string | null }) {
  return <span className="profile-avatar" aria-hidden="true">
    {photo ? <img src={photo} alt="" width={48} height={48} /> : initials(name)}
  </span>;
}

async function resizePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Pilih gambar JPG, PNG, atau WebP.');
  }
  if (file.size > 8 * 1024 * 1024) throw new Error('Ukuran foto maksimal 8 MB.');

  const image = await createImageBitmap(file).catch(() => { throw new Error('Gambar tidak bisa dibuka.'); });
  try {
    const size = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(size, 256);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Foto tidak bisa diproses di browser ini.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', 0.82);
    if (!photo.startsWith('data:image/jpeg;base64,') || photo.length > 96_000) {
      throw new Error('Foto tidak bisa dikompresi. Coba gambar lain.');
    }
    return photo;
  } finally {
    image.close();
  }
}

export function ProfilePhoto({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, saveAppearance, appearanceSaving } = useAuth();
  const [processing, setProcessing] = useState(false);
  const toast = useToast();
  if (!user) return null;

  async function changePhoto(file: File | null) {
    setProcessing(true);
    try {
      const photo = file ? await resizePhoto(file) : null;
      const storage = await saveAppearance({ photo });
      toast(storage === 'browser' ? 'Foto profil diperbarui di browser ini' : 'Foto profil diperbarui');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Foto profil gagal diperbarui', true);
    } finally {
      setProcessing(false);
    }
  }

  return <Modal open={open} title="Foto profil" onClose={onClose}
    footer={<button className="btn" onClick={onClose}>Selesai</button>}>
    <div className="profile-editor">
      <ProfileAvatar name={user.name} photo={user.appearance.photo} />
      <div>
        <strong>{user.name}</strong>
        <p>{user.email}</p>
        <p className="note">JPG, PNG, atau WebP · maksimal 8 MB</p>
      </div>
    </div>
    <div className="row">
      <label className="btn profile-upload">
        <Camera size={17} aria-hidden />
        {processing ? 'Memproses foto…' : 'Unggah foto'}
        <input type="file" className="sr-only" aria-label="Unggah foto profil" accept="image/jpeg,image/png,image/webp"
          disabled={processing || appearanceSaving} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void changePhoto(file);
          }} />
      </label>
      {user.appearance.photo && <button className="btn" disabled={processing || appearanceSaving} onClick={() => changePhoto(null)}>
        <Trash2 size={16} aria-hidden /> Hapus foto
      </button>}
    </div>
  </Modal>;
}
