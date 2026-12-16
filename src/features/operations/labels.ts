/** Label status yang dipakai di halaman operasional dan laporan. */
export const GUEST_STATUS: Record<string, string> = { PROSPECTIVE: 'Calon penyewa', ACTIVE: 'Aktif', INACTIVE: 'Tidak aktif', BLACKLISTED: 'Daftar hitam' };
export const PRIORITIES: Record<string, string> = { LOW: 'Rendah', NORMAL: 'Normal', HIGH: 'Tinggi', URGENT: 'Mendesak' };
export const TICKET_STATUS: Record<string, string> = {
  OPEN: 'Baru', ASSIGNED: 'Ditugaskan', IN_PROGRESS: 'Dikerjakan', WAITING_PARTS: 'Menunggu suku cadang',
  COMPLETED: 'Selesai dikerjakan', VERIFIED: 'Terverifikasi', CLOSED: 'Ditutup',
};
