/** Label status yang dipakai di halaman operasional dan laporan. */
export const GUEST_STATUS: Record<string, string> = { PROSPECTIVE: 'Calon penyewa', ACTIVE: 'Aktif', INACTIVE: 'Tidak aktif', BLACKLISTED: 'Daftar hitam' };
export const GUEST_COLORS: Record<string, string> = { PROSPECTIVE: '--blu', ACTIVE: '--grn', INACTIVE: '--gry', BLACKLISTED: '--red' };
export const PRIORITIES: Record<string, string> = { LOW: 'Rendah', NORMAL: 'Normal', HIGH: 'Tinggi', URGENT: 'Mendesak' };
export const TICKET_STATUS: Record<string, string> = {
  OPEN: 'Baru', ASSIGNED: 'Ditugaskan', IN_PROGRESS: 'Dikerjakan', WAITING_PARTS: 'Menunggu suku cadang',
  COMPLETED: 'Selesai dikerjakan', VERIFIED: 'Terverifikasi', CLOSED: 'Ditutup',
};
export const MAINTENANCE_CATEGORIES: Record<string, string> = {
  AC: 'AC', ELECTRICAL: 'Listrik', PLUMBING: 'Plumbing / air', LIFT: 'Lift', FIRE_SAFETY: 'Proteksi kebakaran', GENSET: 'Genset',
  PUMP: 'Pompa', CLEANING: 'Kebersihan', PEST_CONTROL: 'Pest control', GENERAL: 'Umum',
};
export const INTERVAL_UNITS: Record<string, string> = { DAY: 'hari', WEEK: 'minggu', MONTH: 'bulan' };
export const PRIORITY_COLORS: Record<string, string> = { LOW: '--gry', NORMAL: '--blu', HIGH: '--amb', URGENT: '--red' };
export const TICKET_COLORS: Record<string, string> = {
  OPEN: '--red', ASSIGNED: '--vio', IN_PROGRESS: '--blu', WAITING_PARTS: '--amb', COMPLETED: '--cya', VERIFIED: '--grn', CLOSED: '--gry',
};
