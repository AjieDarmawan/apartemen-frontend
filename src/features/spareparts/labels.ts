export const REQUEST_STATUS: Record<string, string> = { PENDING: 'Perlu disetujui', APPROVED: 'Siap diserahkan', PARTIALLY_APPROVED: 'Disetujui sebagian', REJECTED: 'Ditolak', ISSUED: 'Sudah diserahkan' };
export const REQUEST_COLORS: Record<string, string> = { PENDING: '--amb', APPROVED: '--blu', PARTIALLY_APPROVED: '--blu', REJECTED: '--red', ISSUED: '--grn' };
export const MOVEMENTS: Record<string, string> = { IN: 'Barang masuk', ISSUE: 'Diserahkan ke teknisi', RETURN: 'Sisa dikembalikan', ADJUSTMENT: 'Koreksi hitung fisik', RECEIPT: 'Dibeli', RETURN_VENDOR: 'Retur / batal terima',
  ISSUE_UNIT: 'Dipakai di unit', ISSUE_AREA: 'Dipakai di area umum', ISSUE_PROJECT: 'Dipakai di proyek', ISSUE_HOUSEKEEPING: 'Amenities kamar', REVALUE: 'Nilai disesuaikan' };
export const PART_KINDS: Record<string, string> = { SPARE_PART: 'Suku cadang', MATERIAL: 'Material', AMENITY: 'Amenities', LINEN: 'Linen', OFFICE: 'Perlengkapan kantor', OTHER: 'Lainnya' };

export interface PartRequest {
  id: string; code: string; status: string; notes: string | null; decisionNote: string | null; createdAt: string; requestedByName?: string | null;
  ticket: { id: string; code: string | null; description: string } | null;
  items: { id: string; name: string; unit: string; sku: string; stock: number; requested: number; approved: number | null; used: number | null; usageNote: string | null }[];
}
/** "MCB 16A 2 buah (dipakai 1)" */
export const itemText = (item: PartRequest['items'][number]) =>
  `${item.name} ${item.approved ?? item.requested} ${item.unit}${item.used === null ? '' : ` (dipakai ${item.used})`}`;
