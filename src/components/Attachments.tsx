'use client';

import { useRef, useState } from 'react';
import { Download, Eye, FileText, Trash2, Upload } from 'lucide-react';
import { api, get, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ErrorState, useToast } from './ui';
import { useResource, useWrite } from './Workspace';

export type OwnerType = 'GUEST' | 'PROPERTY' | 'UNIT' | 'PAYMENT' | 'COMPANY' | 'COMPLAINT' | 'MAINTENANCE_TICKET' | 'EXPENSE' | 'UNIT_OWNER' | 'INCIDENT' | 'LOST_FOUND' | 'PATROL_SCAN' | 'ASSET' | 'FACILITY' | 'PAYMENT_CLAIM' | 'INSPECTION' | 'STAY' | 'ADVANCE' | 'GOODS_RECEIPT' | 'VENDOR_BILL' | 'PROJECT' | 'OWNER_AGREEMENT';
type StoredFile = { id: string; category: string; title: string | null; fileName: string; contentType: string; size: number; createdAt: string; previewUrl: string | null };

const CATEGORY_LABEL: Record<string, string> = {
  KTP: 'KTP', PASSPORT: 'Paspor', SIM: 'SIM', KK: 'Kartu keluarga', OTHER: 'Lainnya', DOCUMENT: 'Dokumen', PHOTO: 'Foto', PROOF: 'Bukti bayar', LOGO: 'Logo', BEFORE: 'Foto sebelum', AFTER: 'Foto sesudah',
  RECEIPT: 'Nota / kuitansi', OWNERSHIP: 'Bukti kepemilikan', ID_CARD: 'KTP pemilik', CONTRACT: 'Naskah perjanjian',
};
const IMAGE = 'image/jpeg,image/png,image/webp';
const DOCUMENT = `${IMAGE},application/pdf`;
const MAX_SIZE = 10 * 1024 * 1024;
const IMAGE_ONLY = ['PHOTO', 'LOGO', 'BEFORE', 'AFTER'];

/** Aturan tampilan per pemilik, mengikuti permission backend. */
/** Cukup salah satu izin bila berupa daftar. */
const RULES: Record<OwnerType, { categories: string[]; manage: string | string[]; open: string | string[]; title: string }> = {
  GUEST: { categories: ['KTP', 'PASSPORT', 'SIM', 'KK', 'OTHER'], manage: 'guest.manage', open: 'guest.document.view', title: 'Dokumen identitas' },
  PROPERTY: { categories: ['DOCUMENT', 'PHOTO'], manage: 'property.manage', open: 'property.manage', title: 'Dokumen & foto properti' },
  UNIT: { categories: ['PHOTO'], manage: 'unit.manage', open: 'unit.view', title: 'Foto unit' },
  PAYMENT: { categories: ['PROOF'], manage: 'payment.record', open: 'invoice.view', title: 'Bukti pembayaran' },
  COMPANY: { categories: ['LOGO'], manage: 'settings.manage', open: 'dashboard.view', title: 'Logo perusahaan' },
  COMPLAINT: { categories: ['PHOTO', 'DOCUMENT'], manage: ['complaint.manage', 'complaint.department'], open: ['complaint.manage', 'complaint.department'], title: 'Foto & dokumen komplain' },
  EXPENSE: { categories: ['RECEIPT'], manage: 'expense.manage', open: 'expense.manage', title: 'Nota / kuitansi' },
  UNIT_OWNER: { categories: ['OWNERSHIP', 'ID_CARD', 'OTHER'], manage: 'owner.manage', open: 'owner.manage', title: 'Dokumen pemilik' },
  INCIDENT: { categories: ['PHOTO', 'DOCUMENT'], manage: 'incident.report', open: 'incident.report', title: 'Foto & dokumen kejadian' },
  LOST_FOUND: { categories: ['PHOTO'], manage: 'lostfound.manage', open: 'lostfound.manage', title: 'Foto barang' },
  PATROL_SCAN: { categories: ['PHOTO'], manage: 'security.patrol', open: 'security.patrol', title: 'Foto temuan' },
  ASSET: { categories: ['PHOTO', 'DOCUMENT'], manage: 'asset.manage', open: 'asset.view', title: 'Foto, nota, dan kartu garansi' },
  INSPECTION: { categories: ['PHOTO'], manage: 'asset.check', open: 'asset.view', title: 'Foto inspeksi' },
  STAY: { categories: ['PHOTO'], manage: 'checkin.process', open: 'booking.view', title: 'Foto kondisi unit' },
  FACILITY: { categories: ['PHOTO'], manage: 'facility.manage', open: 'facility.book', title: 'Foto fasilitas' },
  PAYMENT_CLAIM: { categories: ['PROOF'], manage: 'building.billing', open: 'building.billing', title: 'Bukti transfer' },
  ADVANCE: { categories: ['RECEIPT'], manage: 'advance.request', open: ['advance.request', 'advance.approve', 'advance.disburse', 'accounting.view'], title: 'Foto nota' },
  GOODS_RECEIPT: { categories: ['PHOTO', 'DOCUMENT'], manage: 'purchase.receive', open: ['purchase.receive', 'purchase.order', 'bill.manage'], title: 'Foto barang & surat jalan' },
  PROJECT: { categories: ['PHOTO', 'DOCUMENT'], manage: 'project.manage', open: ['project.manage', 'project.approve', 'bill.manage', 'accounting.view'], title: 'Foto, gambar kerja, dan kontrak' },
  OWNER_AGREEMENT: { categories: ['CONTRACT'], manage: 'owner.share.manage', open: ['owner.share.manage', 'owner.share.approve', 'owner.share.pay', 'accounting.view'], title: 'Naskah perjanjian' },
  VENDOR_BILL: { categories: ['DOCUMENT'], manage: 'bill.manage', open: ['bill.manage', 'bill.pay', 'purchase.approve', 'accounting.view'], title: 'Tagihan vendor' },
  MAINTENANCE_TICKET: { categories: ['BEFORE', 'AFTER'], manage: 'maintenance.create', open: 'maintenance.create', title: 'Foto sebelum & sesudah perbaikan' },
};

/** Upload satu file: presigned URL → PUT ke storage → daftarkan ke API. Dipakai juga di luar komponen ini (mis. form pembayaran). */
export async function uploadAttachment(owner: { ownerType: OwnerType; ownerId: string }, category: string, file: File, title?: string, onStep?: (step: string) => void) {
  if (file.size > MAX_SIZE) throw new Error('Ukuran file maksimal 10 MB');
  onStep?.(`Mengunggah ${file.name}…`);
  const { data } = await post<{ key: string; uploadUrl: string; headers: Record<string, string> }>('/files/upload-url', {
    ...owner, category, contentType: file.type, size: file.size,
  });
  const put = await fetch(data.uploadUrl, { method: 'PUT', headers: data.headers, body: file });
  if (!put.ok) throw new Error('Upload ke penyimpanan gagal, coba lagi');
  onStep?.('Memverifikasi file…');
  await post('/files', { ...owner, key: data.key, category, fileName: file.name, title: title || undefined });
}

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * Daftar + upload lampiran ke object storage. Alur: minta presigned URL → PUT langsung ke storage →
 * daftarkan ke API (server memverifikasi file). Dokumen identitas dibuka lewat URL sementara yang tercatat di audit log.
 */
export function Attachments({ ownerType, ownerId, readOnly = false, addOnly = false, heading }: { ownerType: OwnerType; ownerId: string; readOnly?: boolean; /** Boleh menambah, tidak boleh menghapus. */ addOnly?: boolean; heading?: string }) {
  const { can } = useAuth();
  const canAny = (permission: string | string[]) => [permission].flat().some((key) => can(key));
  const toast = useToast();
  const rule = RULES[ownerType];
  const list = useResource<StoredFile[]>(`/files?ownerType=${ownerType}&ownerId=${ownerId}`);
  const input = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState(rule.categories[0]!);
  const [title, setTitle] = useState('');
  const [progress, setProgress] = useState<string>();

  const upload = useWrite(async (file: File) => {
    try {
      await uploadAttachment({ ownerType, ownerId }, category, file, title, setProgress);
    } finally {
      setProgress(undefined);
    }
  }, () => { toast('File tersimpan'); setTitle(''); if (input.current) input.current.value = ''; });

  const remove = useWrite((id: string) => api(`/files/${id}`, { method: 'DELETE' }), () => toast('File dihapus'));

  async function open(file: StoredFile, download = false) {
    try {
      const { data } = await get<{ url: string }>(`/files/${file.id}/url${download ? '?download=1' : ''}`);
      window.open(data.url, '_blank', 'noopener');
    } catch (e) {
      toast((e as Error).message, true);
    }
  }

  const accept = IMAGE_ONLY.includes(category) ? IMAGE : DOCUMENT;
  const files = list.data ?? [];
  const photos = files.filter((f) => f.previewUrl);
  const others = files.filter((f) => !f.previewUrl);

  return (
    <section className="space-y-3">
      <h3>{heading ?? rule.title}</h3>
      {list.error && <ErrorState error={list.error} retry={() => void list.refetch()} />}
      {list.isPending && <p className="note">Memuat lampiran…</p>}
      {!list.isPending && !files.length && <p className="note">Belum ada lampiran.</p>}

      {photos.length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((f) => <figure key={f.id} className="space-y-1">
          <button type="button" className="block w-full overflow-hidden rounded-panel border border-line" onClick={() => open(f)} aria-label={`Buka ${f.fileName}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- URL presigned sementara dari storage */}
            <img src={f.previewUrl!} alt={f.title ?? f.fileName} className="aspect-[4/3] w-full object-cover" loading="lazy" />
          </button>
          <figcaption className="flex items-center justify-between gap-2 text-sm">
            <span className="truncate">{f.title ?? f.fileName}</span>
            {!readOnly && !addOnly && canAny(rule.manage) && <button type="button" className="ib" aria-label={`Hapus ${f.fileName}`} disabled={remove.isPending} onClick={() => confirm(`Hapus ${f.fileName}?`) && remove.mutate(f.id)}><Trash2 size={14} /></button>}
          </figcaption>
        </figure>)}
      </div>}

      {others.length > 0 && <ul className="divide-y divide-line rounded-panel border border-line">
        {others.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-3 p-3">
          <FileText size={18} />
          <div className="min-w-0 flex-1">
            <b>{CATEGORY_LABEL[f.category] ?? f.category}</b>{f.title && <> · {f.title}</>}
            <div className="sub truncate">{f.fileName} · {kb(f.size)} · {new Date(f.createdAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</div>
          </div>
          {canAny(rule.open) && <>
            <button type="button" className="btn s" onClick={() => open(f)}><Eye size={14} />Lihat</button>
            <button type="button" className="btn s" onClick={() => open(f, true)} aria-label={`Unduh ${f.fileName}`}><Download size={14} /></button>
          </>}
          {!readOnly && !addOnly && canAny(rule.manage) && <button type="button" className="btn s d" disabled={remove.isPending} onClick={() => confirm(`Hapus ${f.fileName}?`) && remove.mutate(f.id)}><Trash2 size={14} /></button>}
        </li>)}
      </ul>}
      {ownerType === 'GUEST' && !canAny(rule.open) && others.length > 0 && <p className="note">Anda tidak memiliki izin membuka dokumen identitas.</p>}

      {!readOnly && canAny(rule.manage) && <div className="flex flex-wrap items-end gap-3">
        {rule.categories.length > 1 && <label>Jenis<select value={category} onChange={(e) => setCategory(e.target.value)}>
          {rule.categories.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
        </select></label>}
        {ownerType !== 'UNIT' && <label>Keterangan (opsional)<input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></label>}
        <input ref={input} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); }} />
        <button type="button" className="btn" disabled={upload.isPending} onClick={() => { upload.reset(); input.current?.click(); }}>
          <Upload size={16} />{progress ?? (category === 'LOGO' ? 'Unggah logo' : IMAGE_ONLY.includes(category) ? 'Unggah foto' : 'Unggah dokumen')}
        </button>
        <span className="note">{IMAGE_ONLY.includes(category) ? 'JPG, PNG, WebP' : 'JPG, PNG, WebP, PDF'} · maks. 10 MB</span>
      </div>}
      {upload.error && <ErrorState error={upload.error} />}
    </section>
  );
}
