import { BOOKING_STATUS, RENT_TYPES } from '@/features/bookings/types';
import { INVOICE_TYPES, PAYMENT_METHODS } from '@/features/finance/labels';
import { UNIT_STATUS } from '@/lib/format';

/** Satu bentuk longgar untuk semua baris laporan; tiap laporan hanya mengisi kolomnya sendiri. */
export interface ReportRow {
  id: string; code?: string; status?: string; number?: string; type?: string; method?: string; reference?: string; date?: string; createdAt?: string;
  description?: string | null; receiptNumber?: string | null; invoiceNumber?: string; recordedBy?: string | null; verifiedBy?: string | null; createdBy?: string | null;
  startDate?: string; endDate?: string; dueDate?: string; rentType?: string; nights?: number; emptyNights?: number; occupancy?: number; bookings?: number;
  amount?: number; subtotal?: number; discount?: number; additionalCharges?: number; rent?: number; depositAmount?: number; total?: number; paid?: number; paidAmount?: number; outstanding?: number; revenue?: number; lateDays?: number;
  received?: number; deducted?: number; refunded?: number; held?: number; state?: string; refundedAt?: string | null; refundMethod?: string | null; refundReference?: string | null;
  unitType?: string; location?: string; operationalStatus?: string;
  booking?: { id: string; code: string; guest: { fullName: string; phone: string }; unit: { number: string; unitType: { name: string } } };
  guest?: { fullName: string; phone?: string }; unit?: { number: string; unitType?: { name: string } };
}

type Value = string | number | null | undefined;
export interface ReportColumn {
  label: string; value: (row: ReportRow) => Value;
  /** money dan number rata kanan; day = tanggal kalender; stamp = waktu UTC; booking = tautan ke detail booking. */
  as?: 'money' | 'number' | 'day' | 'stamp' | 'booking';
}
export interface ReportDefinition {
  key: string; label: string; permission: 'report.financial' | 'report.operational'; about: string;
  /** now = posisi saat ini, tanpa pilihan periode. */
  scope: 'period' | 'now';
  columns: ReportColumn[];
  totals: { label: string; value: (rows: ReportRow[]) => number; as?: 'money' | 'number' }[];
  filter?: { label: string; field: keyof ReportRow; options: Record<string, string> };
}

export const DEPOSIT_STATE: Record<string, string> = {
  HELD: 'Ditahan selama sewa', NOT_REQUESTED: 'Belum dikembalikan', WAITING_APPROVAL: 'Menunggu persetujuan', READY_TO_PAY: 'Disetujui, belum dibayar', SETTLED: 'Selesai',
};
const OPERATIONAL: Record<string, string> = { READY: 'Siap huni', CLEANING: UNIT_STATUS.CLEANING!.label, MAINTENANCE: UNIT_STATUS.MAINTENANCE!.label, INACTIVE: 'Nonaktif' };

const name = (labels: Record<string, string>, key?: string | null) => (key ? labels[key] ?? key : null);
const sum = (field: keyof ReportRow) => (rows: ReportRow[]) => rows.reduce((total, row) => total + Number(row[field] ?? 0), 0);
const money = (label: string, field: keyof ReportRow): ReportColumn => ({ label, as: 'money', value: (row) => row[field] as number });
const total = (label: string, field: keyof ReportRow, as: 'money' | 'number' = 'money') => ({ label, value: sum(field), as });

// Sebagian laporan menyimpan booking sebagai relasi, sebagian lagi barisnya sendiri adalah booking.
const bookingCode: ReportColumn = { label: 'Booking', as: 'booking', value: (row) => row.booking?.code ?? row.code };
const guest: ReportColumn = { label: 'Penyewa', value: (row) => (row.booking ?? row).guest?.fullName };
const phone: ReportColumn = { label: 'Telepon', value: (row) => (row.booking ?? row).guest?.phone };
const unit: ReportColumn = { label: 'Unit', value: (row) => {
  const { unit: current } = row.booking ?? row;
  return current && [current.number, current.unitType?.name].filter(Boolean).join(' · ');
} };
const status: ReportColumn = { label: 'Status', value: (row) => name(BOOKING_STATUS, row.status) };
const stay: ReportColumn[] = [{ label: 'Masuk', as: 'day', value: (row) => row.startDate }, { label: 'Keluar', as: 'day', value: (row) => row.endDate }];

const operational = (key: string, label: string, about: string): ReportDefinition => ({
  key, label, about, permission: 'report.operational', scope: 'period',
  filter: { label: 'Status', field: 'status', options: BOOKING_STATUS },
  columns: [bookingCode, guest, unit, ...stay, { label: 'Jenis sewa', value: (row) => name(RENT_TYPES, row.rentType) }, status, money('Total', 'total')],
  totals: [total('Nilai booking', 'total')],
});

export const DETAIL_REPORTS: ReportDefinition[] = [
  {
    key: 'transactions', label: 'Transaksi pembayaran', permission: 'report.financial', scope: 'period',
    about: 'Setiap uang masuk yang sudah diverifikasi pada periode ini. Deposit ikut tampil, tetapi bukan pendapatan. Refund tidak mengurangi angka di sini.',
    filter: { label: 'Metode', field: 'method', options: PAYMENT_METHODS },
    columns: [
      { label: 'Tanggal', as: 'stamp', value: (row) => row.date }, { label: 'No. kwitansi', value: (row) => row.receiptNumber },
      bookingCode, guest, unit, { label: 'Jenis', value: (row) => name(INVOICE_TYPES, row.type) }, { label: 'Metode', value: (row) => name(PAYMENT_METHODS, row.method) }, money('Jumlah', 'amount'),
      { label: 'Referensi', value: (row) => row.reference }, { label: 'Invoice', value: (row) => row.invoiceNumber }, { label: 'Dicatat', value: (row) => row.recordedBy }, { label: 'Diverifikasi', value: (row) => row.verifiedBy },
    ],
    totals: [
      total('Total uang masuk', 'amount'),
      { label: 'Pendapatan', as: 'money', value: (rows) => sum('amount')(rows.filter((row) => row.type !== 'DEPOSIT')) },
      { label: 'Deposit (titipan)', as: 'money', value: (rows) => sum('amount')(rows.filter((row) => row.type === 'DEPOSIT')) },
    ],
  },
  {
    key: 'sold', label: 'Booking terjual', permission: 'report.financial', scope: 'period',
    about: 'Booking yang dibuat pada periode ini dan sudah terkonfirmasi, dengan rincian harga dan sisa tagihannya.',
    filter: { label: 'Jenis sewa', field: 'rentType', options: RENT_TYPES },
    columns: [
      { label: 'Dibuat', as: 'stamp', value: (row) => row.createdAt }, bookingCode, guest, unit, { label: 'Jenis sewa', value: (row) => name(RENT_TYPES, row.rentType) }, ...stay,
      { label: 'Malam', as: 'number', value: (row) => row.nights }, money('Harga sewa', 'subtotal'), money('Diskon', 'discount'), money('Biaya tambahan', 'additionalCharges'), money('Nilai jual', 'rent'),
      money('Deposit', 'depositAmount'), money('Terbayar', 'paid'), money('Sisa tagihan', 'outstanding'), status, { label: 'Petugas', value: (row) => row.createdBy },
    ],
    totals: [total('Nilai jual (tanpa deposit)', 'rent'), total('Malam terjual', 'nights', 'number'), total('Diskon', 'discount'), total('Sisa tagihan', 'outstanding')],
  },
  {
    key: 'units', label: 'Kinerja per unit', permission: 'report.financial', scope: 'period',
    about: 'Semua unit, termasuk yang tidak laku. Pendapatan = uang masuk terverifikasi pada periode ini tanpa deposit.',
    columns: [
      { label: 'Unit', value: (row) => row.number }, { label: 'Tipe', value: (row) => row.unitType }, { label: 'Lokasi', value: (row) => row.location },
      { label: 'Kondisi', value: (row) => name(OPERATIONAL, row.operationalStatus) }, { label: 'Booking', as: 'number', value: (row) => row.bookings },
      { label: 'Malam terisi', as: 'number', value: (row) => row.nights }, { label: 'Malam kosong', as: 'number', value: (row) => row.emptyNights },
      { label: 'Okupansi (%)', as: 'number', value: (row) => row.occupancy }, money('Pendapatan', 'revenue'),
    ],
    totals: [total('Pendapatan', 'revenue'), total('Malam terisi', 'nights', 'number'), { label: 'Unit tanpa penghuni', as: 'number', value: (rows) => rows.filter((row) => !row.nights).length }],
  },
  {
    key: 'receivables', label: 'Tagihan terbuka', permission: 'report.financial', scope: 'now',
    about: 'Semua tagihan yang masih terbuka saat ini, dari jatuh tempo paling lama.',
    filter: { label: 'Jenis', field: 'type', options: INVOICE_TYPES },
    columns: [
      { label: 'Jatuh tempo', as: 'day', value: (row) => row.dueDate }, { label: 'Telat (hari)', as: 'number', value: (row) => row.lateDays }, { label: 'Invoice', value: (row) => row.number },
      { label: 'Jenis', value: (row) => name(INVOICE_TYPES, row.type) }, bookingCode, guest, phone, unit, money('Total', 'total'), money('Terbayar', 'paidAmount'), money('Sisa', 'outstanding'),
    ],
    totals: [total('Sisa tagihan', 'outstanding'), { label: 'Sudah lewat jatuh tempo', as: 'money', value: (rows) => sum('outstanding')(rows.filter((row) => row.lateDays)) }],
  },
  {
    key: 'deposits', label: 'Deposit', permission: 'report.financial', scope: 'now',
    about: 'Posisi deposit tiap booking saat ini: diterima, dipotong, dikembalikan, dan yang masih dipegang.',
    filter: { label: 'Posisi', field: 'state', options: DEPOSIT_STATE },
    columns: [
      bookingCode, guest, unit, { label: 'Posisi', value: (row) => name(DEPOSIT_STATE, row.state) }, money('Diterima', 'received'), money('Dipotong', 'deducted'), money('Dikembalikan', 'refunded'), money('Masih dipegang', 'held'),
      ...stay, phone, { label: 'Tgl. kembali', as: 'stamp', value: (row) => row.refundedAt },
      { label: 'Via', value: (row) => name(PAYMENT_METHODS, row.refundMethod) }, { label: 'Referensi', value: (row) => row.refundReference },
    ],
    totals: [
      total('Masih dipegang', 'held'), { label: 'Harus dikembalikan', as: 'money', value: (rows) => sum('held')(rows.filter((row) => row.state !== 'HELD')) },
      total('Sudah dikembalikan', 'refunded'), total('Dipotong', 'deducted'),
    ],
  },
  operational('bookings', 'Semua booking', 'Semua booking yang mulai pada periode ini, apa pun statusnya. Maksimal 500 baris terbaru.'),
  operational('check-ins', 'Check-in', 'Penyewa yang sudah masuk, menurut tanggal mulai sewa. Maksimal 500 baris terbaru.'),
  operational('check-outs', 'Check-out', 'Penyewa yang sudah keluar, menurut tanggal selesai sewa. Maksimal 500 baris terbaru.'),
];
