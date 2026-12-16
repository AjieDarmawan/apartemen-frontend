import { useEffect, useState } from 'react';

export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'pos-theme';
const read = (): Theme => { try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } };

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read);
  useEffect(() => {
    const h = document.documentElement;
    if (theme === 'auto') h.removeAttribute('data-theme'); else h.dataset.theme = theme;
    try { localStorage.setItem(KEY, theme); } catch { /* storage diblok */ }
  }, [theme]);
  const cycle = () => {
    document.body.classList.add('tt');
    setTheme((t) => (t === 'auto' ? 'light' : t === 'light' ? 'dark' : 'auto'));
    setTimeout(() => document.body.classList.remove('tt'), 350);
  };
  const label = { auto: 'Ikuti sistem', light: 'Mode terang', dark: 'Mode gelap' }[theme];
  return { theme, cycle, label };
}
