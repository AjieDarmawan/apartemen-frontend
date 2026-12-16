import { useEffect, useState } from 'react';
import type { Appearance } from './api';
import { accentTokens, DEFAULT_ACCENT } from './accent';

export type Theme = Appearance['theme'];
export const THEME_LABEL = { light: 'Terang', dark: 'Gelap' };
export const NEXT_THEME: Record<Theme, Theme> = { light: 'dark', dark: 'light' };

export function applyTheme(theme: Theme, accent = DEFAULT_ACCENT) {
  const root = document.documentElement;
  const { light, dark } = accentTokens(accent);
  root.dataset.theme = theme;
  root.style.setProperty('--accent-light', light);
  root.style.setProperty('--accent-dark', dark);
}
const KEY = 'pos-theme';
const read = (): Theme => { try { const t = localStorage.getItem(KEY); return t === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } };

export function useTheme() {
  const [preference, setPreference] = useState<Theme>();
  const theme = preference ?? 'light';

  useEffect(() => {
    setPreference(read());
  }, []);

  useEffect(() => {
    if (preference === undefined) return;
    applyTheme(preference);
    try { localStorage.setItem(KEY, preference); } catch { /* storage diblok */ }
  }, [preference]);
  const cycle = () => {
    document.body.classList.add('tt');
    setPreference((t) => NEXT_THEME[t ?? 'light']);
    setTimeout(() => document.body.classList.remove('tt'), 350);
  };
  const label = THEME_LABEL[theme];
  return { theme, cycle, label };
}
