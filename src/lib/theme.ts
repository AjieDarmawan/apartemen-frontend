import { useEffect, useState } from 'react';

export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'pos-theme';
const read = (): Theme => { try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } };

export function useTheme() {
  const [preference, setPreference] = useState<Theme>();
  const theme = preference ?? 'auto';

  useEffect(() => {
    setPreference(read());
  }, []);

  useEffect(() => {
    if (preference === undefined) return;
    const h = document.documentElement;
    if (preference === 'auto') h.removeAttribute('data-theme'); else h.dataset.theme = preference;
    try { localStorage.setItem(KEY, preference); } catch { /* storage diblok */ }
  }, [preference]);
  const cycle = () => {
    document.body.classList.add('tt');
    setPreference((t) => (t === 'light' ? 'dark' : t === 'dark' ? 'auto' : 'light'));
    setTimeout(() => document.body.classList.remove('tt'), 350);
  };
  const label = { auto: 'Ikuti sistem', light: 'Mode terang', dark: 'Mode gelap' }[theme];
  return { theme, cycle, label };
}
