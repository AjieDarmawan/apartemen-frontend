'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, X } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post } from '../lib/api';
import { notificationHref } from '../features/operations/notificationLink';
import { useStaffSettings } from '../features/finance/useStaffSettings';

type Notification = { id: string; key: string; message: string; createdAt: string };
const POLL = 20_000;
const MAX = 4;

/**
 * Notifikasi baru (check-in, check-out, kamar siap, komplain, dst.) muncul sebagai pop-up di pojok kanan atas selama halaman terbuka,
 * sampai ditutup atau dibuka. Yang sudah ada saat halaman dimuat tidak dimunculkan lagi. Bisa dimatikan admin di Pengaturan.
 */
export function NotificationPopups() {
  const router = useRouter();
  const client = useQueryClient();
  const enabled = useStaffSettings().data?.webPopup ?? false;
  const latest = useQuery({
    queryKey: ['notification-popups'],
    queryFn: async () => (await get<Notification[]>('/notifications?status=UNREAD&pageSize=10')).data,
    refetchInterval: POLL, enabled,
  });
  const seen = useRef<number | undefined>(undefined);
  const [shown, setShown] = useState<Notification[]>([]);

  useEffect(() => {
    const rows = latest.data;
    if (!rows) return;
    const newest = Math.max(0, ...rows.map((row) => Date.parse(row.createdAt)));
    if (seen.current === undefined) { seen.current = newest || Date.now(); return; }
    const fresh = rows.filter((row) => Date.parse(row.createdAt) > seen.current!);
    if (!fresh.length) return;
    seen.current = newest;
    setShown((current) => [...fresh, ...current.filter((row) => !fresh.some((item) => item.id === row.id))].slice(0, MAX));
    // Angka di lonceng ikut diperbarui.
    void client.invalidateQueries({ queryKey: ['resource', '/notifications?status=UNREAD&pageSize=1'] });
  }, [latest.data, client]);

  const close = (id: string) => setShown((current) => current.filter((row) => row.id !== id));
  async function open(row: Notification) {
    close(row.id);
    await post(`/notifications/${row.id}/read`).catch(() => undefined);
    void client.invalidateQueries({ queryKey: ['resource', '/notifications?status=UNREAD&pageSize=1'] });
    router.push(notificationHref(row.key, row.message) ?? '/notifikasi');
  }

  if (!shown.length) return null;
  return <div className="note-pops" role="region" aria-label="Notifikasi baru" aria-live="polite">
    {shown.length > 1 && <button type="button" className="btn s note-pops-clear" onClick={() => setShown([])}>Tutup semua</button>}
    {shown.map((row) => <div key={row.id} className="note-pop" role="alert">
      <Bell size={18} className="ic" aria-hidden />
      <button type="button" className="note-pop-body" onClick={() => void open(row)}>
        <span>{row.message}</span>
        <small>{new Date(row.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · klik untuk membuka</small>
      </button>
      <button type="button" className="ib" aria-label="Tutup" onClick={() => close(row.id)}><X size={16} /></button>
    </div>)}
  </div>;
}
