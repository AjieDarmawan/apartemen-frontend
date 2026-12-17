/** Rupiah ringkas untuk grafik dan kartu: 12,5 jt, 1,2 M. */
export const rpShort = (n: number) => {
  const abs = Math.abs(n);
  const [div, unit] = abs >= 1e9 ? [1e9, ' M'] : abs >= 1e6 ? [1e6, ' jt'] : abs >= 1e3 ? [1e3, ' rb'] : [1, ''];
  return `${(n / div).toLocaleString('id-ID', { maximumFractionDigits: div === 1 ? 0 : 1 })}${unit}`;
};
export const rp = (n: number | null | undefined) => `Rp\u00a0${Math.round(n ?? 0).toLocaleString('id-ID')}`;
const d = (s: string) => { const [y, m, day] = s.split('-').map(Number); return new Date(y!, m! - 1, day); };
export const fd = (s: string, withYear = false) =>
  d(s).toLocaleDateString('id-ID', withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
export const longDate = (s: string) => d(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export const UNIT_STATUS: Record<string, { label: string; color: string }> = {
  AVAILABLE: { label: 'Kosong, siap disewa', color: '--grn' },
  RESERVED: { label: 'Menunggu pembayaran', color: '--amb' },
  BOOKED: { label: 'Sudah dibooking', color: '--blu' },
  OCCUPIED: { label: 'Dihuni', color: '--vio' },
  CLEANING: { label: 'Sedang dibersihkan', color: '--cya' },
  MAINTENANCE: { label: 'Sedang diperbaiki', color: '--red' },
  INACTIVE: { label: 'Nonaktif', color: '--gry' },
};
export const COMPANY_STATUS: Record<string, { label: string; color: string }> = {
  ACTIVE: { label: 'Aktif', color: '--grn' }, TRIAL: { label: 'Trial', color: '--amb' },
  SUSPENDED: { label: 'Suspended', color: '--red' }, INACTIVE: { label: 'Nonaktif', color: '--gry' },
};
