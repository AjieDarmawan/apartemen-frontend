export const FEE_KINDS: Record<string, string> = {
  IPL: 'IPL', SERVICE_CHARGE: 'Service charge', SINKING_FUND: 'Sinking fund', ELECTRICITY: 'Listrik', WATER: 'Air', LATE_FEE: 'Denda keterlambatan', OTHER: 'Lain-lain',
};
export const RATE_BASIS: Record<string, string> = { PER_M2: 'per m² luas unit', PER_UNIT: 'per unit', PER_USAGE: 'per pemakaian' };
export const UTILITIES: Record<string, string> = { ELECTRICITY: 'Listrik', WATER: 'Air' };
export const UTILITY_UNIT: Record<string, string> = { ELECTRICITY: 'kWh', WATER: 'm³' };
export const BILL_STATUS: Record<string, string> = { UNPAID: 'Belum dibayar', PARTIALLY_PAID: 'Dibayar sebagian', PAID: 'Lunas', OVERDUE: 'Lewat jatuh tempo', CANCELLED: 'Dibatalkan' };
export const DRAFT_STATE: Record<string, { label: string; color: string }> = {
  READY: { label: 'Siap ditagih', color: '--grn' }, ISSUED: { label: 'Sudah terbit', color: '--blu' },
  NO_OWNER: { label: 'Tanpa pemilik', color: '--gry' }, EMPTY: { label: 'Tidak ada tagihan', color: '--gry' },
};
export const EXPENSE_CATEGORIES: Record<string, string> = {
  UTILITY: 'Listrik, air & utilitas', SALARY: 'Gaji & honor', MAINTENANCE: 'Perbaikan & perawatan', CLEANING: 'Kebersihan', SECURITY: 'Keamanan',
  SUPPLIES: 'Perlengkapan', TAX: 'Pajak & retribusi', INSURANCE: 'Asuransi', MARKETING: 'Pemasaran', ADMIN: 'Administrasi & bank', OTHER: 'Lain-lain',
};
export const EXPENSE_STATUS: Record<string, string> = { POSTED: 'Tercatat', VOIDED: 'Dibatalkan' };
/** Cara lunas tanpa uang masuk; dibuat sistem, tidak bisa dipilih. */
export const CASHLESS: Record<string, string> = { OWNER_PAYOUT_OFFSET: 'Dipotong dari bagi hasil', INTERNAL: 'Ditanggung operator', INTERBOOK: 'Ditanggung operator' };
export const CASH_FLOW: Record<string, string> = { IN: 'Masuk', OUT: 'Keluar' };

/** "2026-12" → "Desember 2026". */
export const monthLabel = (period: string) => new Date(`${period.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Bulan sebelum/sesudah, format YYYY-MM. */
export function shiftMonth(period: string, offset: number) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1 + offset, 1));
  return date.toISOString().slice(0, 7);
}
