'use client';

import { useState, type CSSProperties } from 'react';
import { Check, Columns2, Moon, PanelLeft, Sun } from 'lucide-react';
import { Card, useToast } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import type { Appearance } from '@/lib/api';
import { DEFAULT_ACCENT, HEX_COLOR } from '@/lib/accent';

const themes = [
  { value: 'light', label: 'Terang', icon: Sun },
  { value: 'dark', label: 'Gelap', icon: Moon },
] as const;

const sidebars = [
  { value: 'expanded', label: 'Ikon dan teks', icon: PanelLeft },
  { value: 'compact', label: 'Ikon saja', icon: Columns2 },
] as const;

const accents = [
  { label: 'Hijau MKASIR', value: DEFAULT_ACCENT },
  { label: 'Biru', value: '#2563eb' },
  { label: 'Jingga', value: '#ea580c' },
  { label: 'Hijau', value: '#15803d' },
  { label: 'Toska', value: '#0f766e' },
  { label: 'Ungu', value: '#7c3aed' },
  { label: 'Merah', value: '#dc2626' },
  { label: 'Merah muda', value: '#db2777' },
  { label: 'Amber', value: '#ca8a04' },
];

export function AppearanceSettings() {
  const { user, saveAppearance, appearanceSaving } = useAuth();
  const toast = useToast();
  const [custom, setCustom] = useState<string | null>(null);
  if (!user) return null;
  const selected = user.appearance.accent ?? DEFAULT_ACCENT;
  const candidate = (custom ?? selected).trim().toLowerCase();
  const valid = HEX_COLOR.test(candidate);

  async function save(values: Partial<Appearance>) {
    try {
      const storage = await saveAppearance(values);
      if (values.accent) setCustom(null);
      toast(storage === 'browser' ? 'Tampilan disimpan untuk akun ini di browser' : 'Tampilan akun disimpan');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Tampilan gagal disimpan', true);
    }
  }

  return <Card title="Tampilan akun" subtitle="Atur mode, warna aksen, dan sidebar untuk akun Anda.">
    <div className="grid gap-5 lg:grid-cols-2">
      <fieldset disabled={appearanceSaving}>
        <legend className="mb-2 text-sm font-semibold">Mode tampilan</legend>
        <div className="appearance-options">
          {themes.map(({ value, label, icon: Icon }) => (
            <label key={value}>
              <input type="radio" name="theme" value={value} checked={user.appearance.theme === value} onChange={() => save({ theme: value })} />
              <Icon size={18} aria-hidden />{label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={appearanceSaving}>
        <legend className="mb-2 text-sm font-semibold">Sidebar desktop</legend>
        <div className="appearance-options">
          {sidebars.map(({ value, label, icon: Icon }) => (
            <label key={value}>
              <input type="radio" name="sidebar" value={value} checked={user.appearance.sidebar === value} onChange={() => save({ sidebar: value })} />
              <Icon size={18} aria-hidden />{label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
    <fieldset className="accent-settings" disabled={appearanceSaving}>
      <legend>Warna aksen</legend>
      <div className="accent-swatches">
        {accents.map(({ label, value }) => (
          <button key={value} className="accent-option" type="button" aria-pressed={value === selected}
            onClick={() => value === selected ? setCustom(null) : save({ accent: value })}>
            <span className="accent-swatch" style={{ '--swatch': value } as CSSProperties} aria-hidden>
              {value === selected && <Check size={15} />}
            </span>
            {label}
          </button>
        ))}
      </div>
      <form className="accent-custom" onSubmit={(event) => {
        event.preventDefault();
        if (valid && candidate !== selected) void save({ accent: candidate });
      }}>
        <label>
          Warna kustom
          <input type="color" value={valid ? candidate : selected} onChange={(event) => setCustom(event.target.value)} />
        </label>
        <label>
          Kode HEX
          <input value={custom ?? selected} onChange={(event) => setCustom(event.target.value)} placeholder="#20945c"
            maxLength={7} spellCheck={false} autoComplete="off" aria-invalid={!valid} aria-describedby={!valid ? 'accent-error' : undefined} />
        </label>
        <button className="btn p" type="submit" disabled={!valid || candidate === selected}>Simpan warna</button>
        {!valid && <p id="accent-error">Gunakan format #RRGGBB.</p>}
      </form>
    </fieldset>
  </Card>;
}
