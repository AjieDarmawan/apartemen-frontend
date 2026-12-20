export const ASSET_CATEGORIES: Record<string, string> = {
  LIFT: 'Lift', AC: 'AC', GENSET: 'Genset', PUMP: 'Pompa air', ELECTRICAL: 'Kelistrikan', FIRE_SAFETY: 'Alat pemadam & keselamatan', CCTV: 'CCTV & akses',
  FURNITURE: 'Furnitur', ELECTRONIC: 'Elektronik', VEHICLE: 'Kendaraan', TOOL: 'Peralatan kerja', BUILDING: 'Bagian bangunan', RENOVATION: 'Renovasi', OTHER: 'Lainnya',
};
export const CONDITIONS: Record<string, string> = { GOOD: 'Baik', FAIR: 'Cukup', POOR: 'Kurang', BROKEN: 'Rusak' };
export const CONDITION_COLORS: Record<string, string> = { GOOD: '--grn', FAIR: '--blu', POOR: '--amb', BROKEN: '--red' };
export const ASSET_STATUS: Record<string, string> = { ACTIVE: 'Aktif', DISPOSED: 'Dihapuskan' };
export const DISPOSAL: Record<string, string> = { SOLD: 'Dijual', SCRAPPED: 'Dibuang / rongsok', LOST: 'Hilang', DONATED: 'Dihibahkan', RETURNED: 'Dikembalikan ke vendor' };
export const WARRANTY: Record<string, string> = { NONE: 'Tanpa garansi', VALID: 'Masih garansi', SOON: 'Segera habis', EXPIRED: 'Habis' };
export const WARRANTY_COLORS: Record<string, string> = { NONE: '--gry', VALID: '--grn', SOON: '--amb', EXPIRED: '--gry' };
export const EVENTS: Record<string, string> = { REGISTERED: 'Didaftarkan', MOVED: 'Pindah lokasi', CHECKED: 'Dicek', CONDITION: 'Kondisi berubah', DISPOSED: 'Dihapuskan', REVALUED: 'Nilai berubah' };
export const ASSET_SOURCES: Record<string, string> = { GOODS_RECEIPT: 'PO / barang datang', VENDOR_BILL: 'Tagihan vendor', ADVANCE: 'Nota kasbon', EXPENSE: 'Pengeluaran', PROJECT: 'Proyek renovasi' };
export const AUDIT_RESULTS: Record<string, string> = { PENDING: 'Belum dicek', FOUND: 'Sesuai', MISPLACED: 'Beda lokasi', MISSING: 'Tidak ditemukan' };
export const AUDIT_COLORS: Record<string, string> = { PENDING: '--gry', FOUND: '--grn', MISPLACED: '--amb', MISSING: '--red' };
