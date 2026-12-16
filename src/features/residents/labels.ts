export const RESIDENT_TYPES: Record<string, string> = { TENANT: 'Penyewa', OWNER: 'Pemilik tinggal' };
export const RELATIONS: Record<string, string> = {
  SPOUSE: 'Suami / istri', CHILD: 'Anak', PARENT: 'Orang tua', SIBLING: 'Saudara kandung', RELATIVE: 'Kerabat', HOUSEHOLD_STAFF: 'ART / pengasuh / sopir', OTHER: 'Lainnya',
};
export const CARD_KINDS: Record<string, string> = { CARD: 'Kartu akses', KEY: 'Kunci', REMOTE: 'Remote', FOB: 'Key fob / tag' };
export const CARD_HOLDERS: Record<string, string> = { TENANT: 'Penyewa', OWNER: 'Pemilik', MEMBER: 'Anggota hunian', STAFF: 'Staf', OTHER: 'Lainnya' };
export const CARD_STATUS: Record<string, string> = { ACTIVE: 'Aktif', BLOCKED: 'Diblokir', LOST: 'Hilang', RETURNED: 'Dikembalikan' };
export const CARD_COLORS: Record<string, string> = { ACTIVE: '--grn', BLOCKED: '--amb', LOST: '--red', RETURNED: '--gry' };
