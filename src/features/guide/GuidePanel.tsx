'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Lightbulb, X } from 'lucide-react';
import { Icon3D, type Icon3DName } from '@/components/Icon3D';
import { allItems, PLATFORM_MENU, TENANT_MENU, TENANT_SETTINGS } from '@/components/menu';
import { Chip } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { GUIDES, guideFor, type GuideStep } from './guides';

const MENU = [...allItems(TENANT_MENU), TENANT_SETTINGS, ...allItems(PLATFORM_MENU)];
/** Panduan dan tautan notifikasi hanya ditawarkan untuk halaman yang boleh dibuka user. */
export function canOpen(path: string, can: (permission: string) => boolean) {
  const page = path.startsWith('/booking/') && path !== '/booking/baru' ? '/booking' : path;
  // Halaman bertab punya beberapa menu dengan izin berbeda (mis. /iuran dan /iuran?tab=meteran): cukup salah satu.
  const items = MENU.filter((item) => item.path.split('?')[0] === page);
  return !items.length || items.some((item) => !item.anyOf.length || item.anyOf.some((permission) => can(permission)));
}

const STORAGE_KEY = 'mkasir-guide-open';
/** Di layar sempit panel menutupi halaman, jadi tidak dibuka lagi otomatis setelah pindah menu. */
const narrow = () => window.matchMedia('(max-width: 1180px)').matches;
const stored = () => { try { return !narrow() && sessionStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; } };

/** Status buka/tutup panel. Disimpan per tab karena AppShell dibuat ulang di tiap halaman. */
export function useGuide(pathname: string) {
  const { can } = useAuth();
  const [open, setOpen] = useState(stored);
  const toggled = useRef(false);
  const available = !!guideFor(pathname) && canOpen(pathname, can);
  function change(next: boolean) {
    toggled.current = true;
    setOpen(next);
    try { sessionStorage.setItem(STORAGE_KEY, next ? '1' : '0'); } catch { /* storage diblokir */ }
  }
  return { available, open: open && available, change, toggled };
}

/** "[Simpan]" → Simpan (tebal). */
export const rich = (text: string) => text.split(/\[([^\]]+)\]/).map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part));

/** Panduan halaman yang sedang dibuka. Tidak memblokir halaman, jadi bisa dibaca sambil bekerja. */
export function GuidePanel({ pathname, focus, onClose }: { pathname: string; focus: boolean; onClose: () => void }) {
  const { can } = useAuth();
  const ref = useRef<HTMLElement>(null);
  const guide = guideFor(pathname);

  // Fokus hanya bila panel dibuka lewat tombol, bukan saat muncul lagi setelah pindah menu.
  useEffect(() => { if (focus) ref.current?.focus(); }, [focus]);
  if (!guide) return null;

  const allowed = (step: GuideStep) => !step.need || step.need.some((permission) => can(permission));
  const steps = guide.steps.filter(allowed);
  const tips = guide.tips?.filter(allowed) ?? [];
  const next = (guide.next ?? []).filter((path) => canOpen(path, can));
  const icon: Icon3DName = MENU.find((item) => item.path === pathname)?.icon ?? (pathname.startsWith('/booking') ? 'calendar' : 'gear');

  return <aside id="guide-panel" className="guide" ref={ref} tabIndex={-1} aria-label={`Panduan ${guide.title}`}
    onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
    <header>
      <Icon3D name={icon} size={32} />
      <div><small>Panduan</small><h2>{guide.title}</h2></div>
      <button type="button" className="ib" onClick={onClose} aria-label="Tutup panduan"><X size={18} /></button>
    </header>
    <div className="guide-body">
      <p className="guide-purpose">{guide.purpose}</p>
      <section><h3>Cara pakai</h3>
        <ol className="guide-steps">{steps.map((step) => <li key={step.text}><span>{rich(step.text)}</span></li>)}</ol>
      </section>
      {guide.statuses && <section><h3>Arti status</h3>
        <dl className="guide-statuses">{guide.statuses.map((status) => <div key={status.label}>
          <dt><Chip color={status.color}>{status.label}</Chip></dt><dd>{status.meaning}</dd>
        </div>)}</dl>
      </section>}
      {tips.length > 0 && <section className="guide-tips"><h3><Lightbulb size={16} aria-hidden />Perlu diingat</h3>
        <ul>{tips.map((tip) => <li key={tip.text}>{rich(tip.text)}</li>)}</ul>
      </section>}
      {next.length > 0 && <section><h3>Menu terkait</h3>
        <div className="guide-next">{next.map((path) => <Link key={path} href={path}
          onClick={() => { if (narrow()) onClose(); }}>{GUIDES[path]?.title}<ArrowRight size={15} aria-hidden /></Link>)}</div>
      </section>}
    </div>
  </aside>;
}
