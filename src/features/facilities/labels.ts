export const FACILITY_KINDS: Record<string, string> = {
  POOL: 'Kolam renang', GYM: 'Gym', MEETING_ROOM: 'Meeting room', BALLROOM: 'Ballroom / aula', COURT: 'Lapangan', BBQ: 'Area BBQ', PLAYGROUND: 'Taman bermain', OTHER: 'Lainnya',
};
export const FACILITY_MODES: Record<string, string> = { EXCLUSIVE: 'Eksklusif (satu pemesan per waktu)', SHARED: 'Bersama (dibatasi kapasitas)' };
export const RESERVATION_STATUS: Record<string, string> = {
  PENDING: 'Menunggu persetujuan', CONFIRMED: 'Terkonfirmasi', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan', COMPLETED: 'Selesai',
};
export const RESERVATION_COLORS: Record<string, string> = { PENDING: '--amb', CONFIRMED: '--blu', REJECTED: '--red', CANCELLED: '--gry', COMPLETED: '--grn' };
/** Lama lewat jam, mis. "1 jam 20 menit". */
export const duration = (minute: number) => [minute >= 60 && `${Math.floor(minute / 60)} jam`, (minute % 60 > 0 || !minute) && `${minute % 60} menit`].filter(Boolean).join(' ');
/** "HH:MM" → menit. */
export const minutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h! * 60 + m!; };
export const hhmm = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
