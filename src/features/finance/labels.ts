export const INVOICE_TYPES: Record<string, string> = { RENTAL: 'Sewa', DEPOSIT: 'Deposit', ADDITIONAL: 'Biaya tambahan', PENALTY: 'Denda' };
export const INVOICE_STATUS: Record<string, string> = {
  UNPAID: 'Belum dibayar', PARTIALLY_PAID: 'Dibayar sebagian', PAID: 'Lunas', OVERDUE: 'Jatuh tempo', CANCELLED: 'Dibatalkan', REFUNDED: 'Dikembalikan',
};
/** Warna chip status (token CSS): hijau selesai, kuning menunggu, merah bermasalah, abu-abu tidak aktif. */
export const FINANCE_COLORS: Record<string, string> = {
  UNPAID: '--amb', PARTIALLY_PAID: '--blu', PAID: '--grn', OVERDUE: '--red', CANCELLED: '--gry', REFUNDED: '--gry',
  PENDING_VERIFICATION: '--amb', VERIFIED: '--grn', REJECTED: '--red', POSTED: '--grn', PENDING_APPROVAL: '--amb', APPROVED: '--blu', VOIDED: '--gry',
};
export const PAYMENT_METHODS: Record<string, string> = { BANK_TRANSFER: 'Transfer bank', CASH: 'Tunai', QRIS_STATIC: 'QRIS', DEBIT_CARD: 'Kartu debit' };
export const PAYMENT_STATUS: Record<string, string> = { PENDING_VERIFICATION: 'Menunggu verifikasi', VERIFIED: 'Diterima', REJECTED: 'Ditolak', VOIDED: 'Dibatalkan' };
export const DEPOSIT_TYPES: Record<string, string> = { RECEIVED: 'Diterima', DEDUCTION: 'Potongan', REFUND: 'Pengembalian' };
export const DEPOSIT_STATUS: Record<string, string> = { POSTED: 'Tercatat', PENDING_APPROVAL: 'Menunggu persetujuan', APPROVED: 'Disetujui, belum dibayar', PAID: 'Sudah dikembalikan', REJECTED: 'Ditolak', VOIDED: 'Dibatalkan' };

const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

function words(n: number): string {
  if (n < 12) return SATUAN[n]!;
  if (n < 20) return `${words(n - 10)} belas`;
  if (n < 100) return `${words(Math.floor(n / 10))} puluh ${words(n % 10)}`;
  if (n < 200) return `seratus ${words(n - 100)}`;
  if (n < 1000) return `${words(Math.floor(n / 100))} ratus ${words(n % 100)}`;
  if (n < 2000) return `seribu ${words(n - 1000)}`;
  for (const [size, name] of [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']] as const) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`;
  }
  return '';
}

/** Terbilang rupiah untuk kwitansi, mis. 1.250.000 → "Satu juta dua ratus lima puluh ribu rupiah". */
export function terbilang(amount: number) {
  const n = Math.round(Math.abs(amount));
  const text = n === 0 ? 'nol' : words(n).replace(/\s+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1) + ' rupiah';
}
