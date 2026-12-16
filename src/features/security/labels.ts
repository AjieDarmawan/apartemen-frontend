export const SUBJECTS: Record<string, string> = {
  RESIDENT: 'Penghuni', VISITOR: 'Tamu', CONTRACTOR: 'Kontraktor / vendor', COURIER: 'Kurir', STAFF: 'Staf', VEHICLE: 'Kendaraan', OTHER: 'Lainnya',
};
export const DIRECTIONS: Record<string, string> = { IN: 'Masuk', OUT: 'Keluar' };

export const ID_TYPES: Record<string, string> = { KTP: 'KTP', SIM: 'SIM', PASSPORT: 'Paspor', OTHER: 'Lainnya' };

export const INCIDENT_TYPES: Record<string, string> = {
  THEFT: 'Pencurian', DAMAGE: 'Kerusakan / vandalisme', DISTURBANCE: 'Keributan', ACCIDENT: 'Kecelakaan', FIRE: 'Kebakaran', MEDICAL: 'Darurat medis',
  SUSPICIOUS: 'Orang / aktivitas mencurigakan', ACCESS_VIOLATION: 'Pelanggaran akses', FLOOD: 'Banjir / kebocoran besar', OTHER: 'Lainnya',
};
export const SEVERITIES: Record<string, string> = { LOW: 'Rendah', MEDIUM: 'Sedang', HIGH: 'Tinggi', CRITICAL: 'Kritis' };
export const SEVERITY_COLORS: Record<string, string> = { LOW: '--gry', MEDIUM: '--blu', HIGH: '--amb', CRITICAL: '--red' };
export const INCIDENT_STATUS: Record<string, string> = { OPEN: 'Baru', INVESTIGATING: 'Ditangani', RESOLVED: 'Selesai' };
export const INCIDENT_COLORS: Record<string, string> = { OPEN: '--red', INVESTIGATING: '--amb', RESOLVED: '--grn' };

export const CAMERA_STATUS: Record<string, string> = { ONLINE: 'Normal', OFFLINE: 'Mati / tidak ada gambar', DAMAGED: 'Rusak' };
export const CAMERA_COLORS: Record<string, string> = { ONLINE: '--grn', OFFLINE: '--amb', DAMAGED: '--red' };

export const LF_KINDS: Record<string, string> = { FOUND: 'Barang temuan', LOST: 'Laporan kehilangan' };
export const LF_CATEGORIES: Record<string, string> = {
  ELECTRONICS: 'Elektronik / HP', WALLET: 'Dompet / uang', KEYS: 'Kunci / kartu akses', DOCUMENT: 'Dokumen', JEWELRY: 'Perhiasan / jam',
  CLOTHING: 'Pakaian', BAG: 'Tas', OTHER: 'Lainnya',
};
export const LF_STATUS: Record<string, string> = { OPEN: 'Terbuka', RETURNED: 'Dikembalikan', DISPOSED: 'Dimusnahkan / disumbangkan', CLOSED: 'Ditutup' };
export const LF_COLORS: Record<string, string> = { OPEN: '--amb', RETURNED: '--grn', DISPOSED: '--gry', CLOSED: '--gry' };

export const SLOT_STATUS: Record<string, string> = { DONE: 'Terlaksana', MISSED: 'Terlewat', PENDING: 'Menunggu', UPCOMING: 'Berikutnya' };
export const SLOT_COLORS: Record<string, string> = { DONE: '--grn', MISSED: '--red', PENDING: '--amb', UPCOMING: '--gry' };

export const clock = (stamp: string) => new Date(stamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const when = (stamp: string) => new Date(stamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
/** Nilai default input datetime-local: sekarang (waktu lokal browser). */
export const nowLocal = () => { const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); return now.toISOString().slice(0, 16); };
/** datetime-local → ISO dengan offset browser. */
export const toIso = (value: string) => value ? new Date(value).toISOString() : undefined;
