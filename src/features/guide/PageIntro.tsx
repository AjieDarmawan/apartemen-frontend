'use client';

import { useState } from 'react';
import { BookOpen, CircleHelp, X } from 'lucide-react';
import { Icon3D, type Icon3DName } from '@/components/Icon3D';
import { allItems, PLATFORM_MENU, TENANT_MENU } from '@/components/menu';
import { INTROS } from './intros';

const MENU = [...allItems(TENANT_MENU), ...allItems(PLATFORM_MENU)];
const iconFor = (key: string): Icon3DName =>
  (MENU.find((item) => item.path === key) ?? MENU.find((item) => item.path === key.split('?')[0]))?.icon ?? (key.startsWith('/booking') ? 'calendar' : 'bell');

/** Sapaan di atas halaman. Bisa disembunyikan per menu dan per user; tombol kecil untuk membukanya lagi tetap ada. */
export function PageIntro({ introKey, userId, name, onGuide }: { introKey: string; userId: string; name: string; onGuide?: () => void }) {
  const storageKey = `mkasir-intro-hidden:${userId}:${introKey}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(storageKey) === '1'; } catch { return false; } });
  const intro = INTROS[introKey]!;

  function change(next: boolean) {
    setHidden(next);
    try { if (next) localStorage.setItem(storageKey, '1'); else localStorage.removeItem(storageKey); } catch { /* storage diblokir */ }
  }

  if (hidden) return <button type="button" className="intro-show" aria-expanded={false} onClick={() => change(false)}>
    <CircleHelp size={15} aria-hidden />Menu ini untuk apa?
  </button>;

  return <section className="intro" aria-label={`Penjelasan menu ${intro.title}`}>
    <Icon3D name={iconFor(introKey)} size={44} />
    <div>
      <h2>Halo {name}, ini menu {intro.title}</h2>
      <p>{intro.about}</p>
      <p><b>Contoh dipakai saat:</b> {intro.example}</p>
      {onGuide && <button type="button" className="btn s" onClick={onGuide}><BookOpen size={15} aria-hidden />Lihat cara pakai</button>}
    </div>
    <button type="button" className="ib" onClick={() => change(true)} aria-label="Sembunyikan penjelasan menu ini" title="Sembunyikan"><X size={18} aria-hidden /></button>
  </section>;
}
