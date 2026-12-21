import { BOOKING_STATUS, RENT_TYPES, rentName } from '@/features/bookings/types';
import { DEPOSIT_STATUS, INVOICE_STATUS, INVOICE_TYPES, PAYMENT_METHODS } from '@/features/finance/labels';
import { GUEST_STATUS, MAINTENANCE_CATEGORIES, PRIORITIES, TICKET_STATUS } from '@/features/operations/labels';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUS } from '@/features/frontoffice/labels';
import { UNIT_STATUS } from '@/lib/format';
import { RESERVATION_STATUS } from '@/features/facilities/labels';
import { INCIDENT_COLORS, INCIDENT_STATUS, INCIDENT_TYPES, SEVERITIES, SEVERITY_COLORS, SLOT_COLORS, SLOT_STATUS } from '@/features/security/labels';
import { ASSET_CATEGORIES, ASSET_STATUS, CONDITION_COLORS, CONDITIONS } from '@/features/assets/labels';
import { BILL_STATUS, CASH_FLOW, EXPENSE_CATEGORIES, EXPENSE_STATUS, monthLabel } from '@/features/building/labels';

/** Satu bentuk longgar untuk semua baris laporan; tiap laporan hanya mengisi kolomnya sendiri. */
export interface ReportRow {
  id: string; code?: string; status?: string; number?: string; type?: string; method?: string; reference?: string; date?: string; createdAt?: string;
  description?: string | null; receiptNumber?: string | null; invoiceNumber?: string; recordedBy?: string | null; verifiedBy?: string | null; createdBy?: string | null;
  startDate?: string; endDate?: string; dueDate?: string | null; rentType?: string; rentalName?: string | null; nights?: number; emptyNights?: number; occupancy?: number; bookings?: number;
  amount?: number; subtotal?: number; discount?: number; additionalCharges?: number; rent?: number; depositAmount?: number; total?: number; paid?: number; paidAmount?: number; outstanding?: number; revenue?: number; lateDays?: number;
  received?: number; deducted?: number; refunded?: number; held?: number; state?: string; refundedAt?: string | null; refundMethod?: string | null; refundReference?: string | null;
  unitType?: string; location?: string | null; operationalStatus?: string;
  kind?: string; reason?: string | null; invoiceStatus?: string; refundStatus?: string; paidAt?: string | null; paidBy?: string | null; daysLeft?: number;
  unitStatus?: string; guestName?: string | null; until?: string | null; currentCode?: string | null; nextCode?: string | null; nextStart?: string | null;
  fullName?: string; phone?: string; email?: string | null; guestStatus?: string; lastStay?: string | null;
  name?: string; purpose?: string; vehiclePlate?: string | null; arrivedAt?: string; departedAt?: string | null; minutes?: number | null;
  priority?: string; ticketStatus?: string; cost?: number; assignedTo?: string | null; reportedBy?: string | null;
  category?: string; complaintStatus?: string; reporterName?: string; resolvedAt?: string | null; hours?: number; slaMet?: boolean; escalated?: boolean; rating?: number | null; reopened?: number;
  source?: string; scheduledFor?: string | null;
  roles?: string; isActive?: boolean; checkIns?: number; checkOuts?: number; payments?: number; visitors?: number; parcels?: number; complaintsResolved?: number; complaintsOnTime?: number;
  resolveHours?: number | null; ratings?: number; ticketsCompleted?: number; ticketHours?: number | null; ticketsOpen?: number; gateLogs?: number; patrols?: number; patrolCoverage?: number | null; incidents?: number; actions?: number;
  severity?: string; emergency?: boolean; incidentStatus?: string; guard?: string | null; roundStatus?: string; scanned?: number; checkpointTotal?: number; coverage?: number; issues?: number;
  checkpointName?: string; scanCondition?: string; incidentCode?: string | null; position?: string | null; accuracyM?: number | null; distanceM?: number | null; isFar?: boolean; slotStatus?: string; patrolType?: string;
  assetCategory?: string; assetStatus?: string; condition?: string; bookValue?: number; depreciation?: number; tickets?: number;
  entered?: number; inside?: number; enteredAt?: string | null; exitedAt?: string | null; overtimeMinutes?: number;
  invoices?: number; billed?: number; paymentState?: string;
  facilityName?: string; reserverName?: string; participants?: number; time?: string; reservationStatus?: string; fee?: number;
  flow?: string; vendor?: string | null; propertyName?: string | null; expenseStatus?: string; unitNumber?: string | null; ownerName?: string; period?: string | null;
  booking?: { id: string; code: string; guest: { fullName: string; phone: string }; unit: { number: string; unitType: { name: string } } };
  guest?: { fullName: string; phone?: string }; unit?: { number: string; unitType?: { name: string } };
}

type Value = string | number | null | undefined;
export interface ReportColumn {
  label: string; value: (row: ReportRow) => Value;
  /** money dan number rata kanan; day = tanggal kalender; stamp = waktu UTC; booking = tautan ke detail booking; map = "lat,lng" jadi tautan peta. */
  as?: 'money' | 'number' | 'day' | 'stamp' | 'booking' | 'map';
  /** Tampil sebagai label berwarna (variabel CSS). */
  color?: (row: ReportRow) => string | undefined;
}
export interface ReportSeries { label: string; color: string; value: (row: ReportRow) => number }
interface ChartBase {
  title: string; note?: string; as?: 'money'; suffix?: string;
  /** Tanpa series = jumlah baris. */
  series?: ReportSeries[];
  only?: (row: ReportRow) => boolean;
}
export type ReportChart =
  | ChartBase & { kind: 'rank'; by: (row: ReportRow) => string | null | undefined; /** Urutan; bawaan = total terbesar. */ sort?: (values: number[]) => number }
  | ChartBase & { kind: 'trend' | 'hours'; at: (row: ReportRow) => string | null | undefined };
export interface ReportDefinition {
  key: string; label: string; permission: 'report.financial' | 'report.operational'; about: string;
  /** now = posisi saat ini, tanpa pilihan periode. */
  scope: 'period' | 'now';
  /** Periode ke depan (mis. sewa akan berakhir); bawaan 30 hari ke depan. */
  upcoming?: boolean;
  columns: ReportColumn[];
  totals: { label: string; value: (rows: ReportRow[]) => number; as?: 'money' | 'number' }[];
  filter?: { label: string; field: keyof ReportRow; options: Record<string, string> };
  charts?: ReportChart[];
}

export const DEPOSIT_STATE: Record<string, string> = {
  HELD: 'Disimpan selama sewa', NOT_REQUESTED: 'Belum dikembalikan', WAITING_APPROVAL: 'Menunggu persetujuan', READY_TO_PAY: 'Disetujui, belum dibayar', SETTLED: 'Selesai',
};
const PAYMENT_STATE: Record<string, string> = { PAID: 'Lunas', PARTIAL: 'Dibayar sebagian', UNPAID: 'Belum dibayar', LATE: 'Telat' };
const PAYMENT_STATE_COLORS: Record<string, string> = { PAID: '--grn', PARTIAL: '--blu', UNPAID: '--amb', LATE: '--red' };
const PENALTY_KIND: Record<string, string> = { PENALTY_INVOICE: 'Invoice denda', ADDITIONAL_INVOICE: 'Biaya tambahan', DEPOSIT_DEDUCTION: 'Potongan deposit' };
const OPERATIONAL: Record<string, string> = { READY: 'Siap huni', CLEANING: UNIT_STATUS.CLEANING!.label, MAINTENANCE: UNIT_STATUS.MAINTENANCE!.label, INACTIVE: 'Nonaktif' };

const name = (labels: Record<string, string>, key?: string | null) => (key ? labels[key] ?? key : null);
const sum = (field: keyof ReportRow) => (rows: ReportRow[]) => rows.reduce((total, row) => total + Number(row[field] ?? 0), 0);
const money = (label: string, field: keyof ReportRow): ReportColumn => ({ label, as: 'money', value: (row) => row[field] as number });
const total = (label: string, field: keyof ReportRow, as: 'money' | 'number' = 'money') => ({ label, value: sum(field), as });

// ───── Grafik ─────
const measure = (label: string, field: keyof ReportRow, color = '--pri'): ReportSeries => ({ label, color, value: (row) => Number(row[field] ?? 0) });
const when = (label: string, color: string, test: (row: ReportRow) => boolean): ReportSeries => ({ label, color, value: (row) => (test(row) ? 1 : 0) });
const unitNumber = (row: ReportRow) => (row.booking?.unit ?? row.unit)?.number ?? row.unitNumber;
const unitTypeName = (row: ReportRow) => (row.booking?.unit ?? row.unit)?.unitType?.name;
const aging = (row: ReportRow) => { const late = row.lateDays ?? 0; return late <= 0 ? 'Belum jatuh tempo' : late <= 30 ? 'Telat 1–30 hari' : late <= 60 ? 'Telat 31–60 hari' : late <= 90 ? 'Telat 61–90 hari' : 'Telat lebih dari 90 hari'; };
export const SCAN_CONDITION: Record<string, string> = { OK: 'Aman', ISSUE: 'Ada masalah', MISSED: 'Tidak dipindai' };
export const SCAN_COLORS: Record<string, string> = { OK: '--grn', ISSUE: '--red', MISSED: '--gry' };
const SCANS = [when('Aman', '--grn', (row) => row.scanCondition === 'OK'), when('Masalah', '--red', (row) => row.scanCondition === 'ISSUE'), when('Tidak dipindai', '--gry', (row) => row.scanCondition === 'MISSED')];
const SLOTS = [when('Terlaksana', '--grn', (row) => row.slotStatus === 'DONE'), when('Terlewat', '--red', (row) => row.slotStatus === 'MISSED')];
const SLA = [when('Tepat waktu', '--grn', (row) => !!row.slaMet), when('Terlambat', '--red', (row) => !row.slaMet)];
const FLOWS: ReportSeries[] = [{ label: 'Masuk', color: '--pri', value: (row) => (row.flow === 'IN' ? row.amount ?? 0 : 0) }, { label: 'Keluar', color: '--amb', value: (row) => (row.flow === 'OUT' ? row.amount ?? 0 : 0) }];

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

const operational = (key: string, label: string, about: string, at: 'startDate' | 'endDate' = 'startDate'): ReportDefinition => ({
  key, label, about, permission: 'report.operational', scope: 'period',
  filter: { label: 'Status', field: 'status', options: BOOKING_STATUS },
  charts: [
    { kind: 'trend', title: `${label} dari waktu ke waktu`, at: (row) => row[at]?.slice(0, 10) },
    { kind: 'rank', title: 'Menurut jenis sewa', by: (row) => rentName(row) },
    { kind: 'rank', title: 'Menurut status', by: (row) => name(BOOKING_STATUS, row.status) },
  ],
  columns: [bookingCode, guest, unit, ...stay, { label: 'Jenis sewa', value: (row) => rentName(row) }, status, money('Total', 'total')],
  totals: [total('Nilai booking', 'total')],
});

export const DETAIL_REPORTS: ReportDefinition[] = [
  {
    key: 'transactions', label: 'Transaksi pembayaran', permission: 'report.financial', scope: 'period',
    about: 'Setiap uang masuk yang sudah diverifikasi pada periode ini. Deposit ikut tampil, tetapi bukan pendapatan. Refund tidak mengurangi angka di sini.',
    filter: { label: 'Metode', field: 'method', options: PAYMENT_METHODS },
    charts: [
      { kind: 'trend', title: 'Uang masuk dari waktu ke waktu', at: (row) => row.date, as: 'money', series: [measure('Uang masuk', 'amount')] },
      { kind: 'rank', title: 'Menurut metode pembayaran', by: (row) => name(PAYMENT_METHODS, row.method), as: 'money', series: [measure('Uang masuk', 'amount')] },
      { kind: 'rank', title: 'Menurut jenis tagihan', by: (row) => name(INVOICE_TYPES, row.type), as: 'money', series: [measure('Uang masuk', 'amount')] },
    ],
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
    key: 'sold', label: 'Booking baru', permission: 'report.financial', scope: 'period',
    about: 'Booking yang dibuat pada periode ini dan sudah terkonfirmasi, dengan rincian harga dan sisa tagihannya.',
    filter: { label: 'Jenis sewa', field: 'rentType', options: RENT_TYPES },
    charts: [
      { kind: 'trend', title: 'Nilai booking baru', at: (row) => row.createdAt, as: 'money', series: [measure('Nilai booking', 'rent')] },
      { kind: 'rank', title: 'Tipe unit paling banyak dibooking', by: (row) => unitTypeName(row) },
      { kind: 'rank', title: 'Menurut jenis sewa', by: (row) => rentName(row), as: 'money', series: [measure('Nilai booking', 'rent')] },
      { kind: 'rank', title: 'Nilai booking per petugas', by: (row) => row.createdBy, as: 'money', series: [measure('Nilai booking', 'rent')] },
    ],
    columns: [
      { label: 'Dibuat', as: 'stamp', value: (row) => row.createdAt }, bookingCode, guest, unit, { label: 'Jenis sewa', value: (row) => rentName(row) }, ...stay,
      { label: 'Malam', as: 'number', value: (row) => row.nights }, money('Harga sewa', 'subtotal'), money('Diskon', 'discount'), money('Biaya tambahan', 'additionalCharges'), money('Nilai booking', 'rent'),
      money('Deposit', 'depositAmount'), money('Terbayar', 'paid'), money('Sisa tagihan', 'outstanding'), status, { label: 'Petugas', value: (row) => row.createdBy },
    ],
    totals: [total('Nilai booking (tanpa deposit)', 'rent'), total('Total malam disewa', 'nights', 'number'), total('Diskon', 'discount'), total('Sisa tagihan', 'outstanding')],
  },
  {
    key: 'units', label: 'Pendapatan & hunian per unit', permission: 'report.financial', scope: 'period',
    about: 'Semua unit, termasuk yang tidak disewa. Pendapatan = uang masuk terverifikasi pada periode ini tanpa deposit.',
    charts: [
      { kind: 'rank', title: 'Unit dengan pendapatan tertinggi', by: (row) => row.number, as: 'money', series: [measure('Pendapatan', 'revenue')] },
      { kind: 'rank', title: 'Unit paling lama kosong', by: (row) => row.number, suffix: ' malam', series: [measure('Malam kosong', 'emptyNights')] },
      { kind: 'rank', title: 'Pendapatan per tipe unit', by: (row) => row.unitType, as: 'money', series: [measure('Pendapatan', 'revenue')] },
    ],
    columns: [
      { label: 'Unit', value: (row) => row.number }, { label: 'Tipe', value: (row) => row.unitType }, { label: 'Lokasi', value: (row) => row.location },
      { label: 'Kondisi', value: (row) => name(OPERATIONAL, row.operationalStatus) }, { label: 'Booking', as: 'number', value: (row) => row.bookings },
      { label: 'Malam terisi', as: 'number', value: (row) => row.nights }, { label: 'Malam kosong', as: 'number', value: (row) => row.emptyNights },
      { label: 'Tingkat hunian (%)', as: 'number', value: (row) => row.occupancy }, money('Pendapatan', 'revenue'),
    ],
    totals: [total('Pendapatan', 'revenue'), total('Malam terisi', 'nights', 'number'), { label: 'Unit tanpa penghuni', as: 'number', value: (rows) => rows.filter((row) => !row.nights).length }],
  },
  {
    key: 'rent-payments', label: 'Pembayaran sewa per penghuni', permission: 'report.financial', scope: 'period',
    about: 'Tagihan sewa yang jatuh tempo pada periode ini, dijumlah per booking: berapa yang sudah dibayar, sisanya, dan siapa yang telat. Deposit, denda, dan biaya tambahan tidak ikut.',
    filter: { label: 'Status bayar', field: 'paymentState', options: PAYMENT_STATE },
    charts: [
      { kind: 'rank', title: 'Sudah dan belum dibayar menurut status', by: (row) => name(PAYMENT_STATE, row.paymentState), as: 'money', series: [measure('Terbayar', 'paid', '--grn'), measure('Belum dibayar', 'outstanding', '--red')] },
      { kind: 'rank', title: 'Penghuni dengan sisa sewa terbesar', by: (row) => row.booking?.guest.fullName, as: 'money', series: [measure('Belum dibayar', 'outstanding', '--red')] },
    ],
    columns: [
      { ...guest, label: 'Penghuni' }, unit, bookingCode, { label: 'Status bayar', value: (row) => name(PAYMENT_STATE, row.paymentState), color: (row) => PAYMENT_STATE_COLORS[row.paymentState ?? ''] },
      { label: 'Jumlah tagihan', as: 'number', value: (row) => row.invoices }, money('Tagihan sewa', 'billed'), money('Terbayar', 'paid'), money('Sisa', 'outstanding'),
      { label: 'Jatuh tempo', as: 'day', value: (row) => row.dueDate }, { label: 'Telat (hari)', as: 'number', value: (row) => row.lateDays },
      { label: 'Terakhir bayar', as: 'stamp', value: (row) => row.paidAt }, { label: 'Via', value: (row) => name(PAYMENT_METHODS, row.method) },
      { label: 'Jenis sewa', value: (row) => rentName(row) }, ...stay, phone,
    ],
    totals: [total('Tagihan sewa', 'billed'), total('Terbayar', 'paid'), total('Belum dibayar', 'outstanding'), { label: 'Penghuni telat', as: 'number', value: (rows) => rows.filter((row) => row.paymentState === 'LATE').length }],
  },
  {
    key: 'receivables', label: 'Tagihan belum dibayar', permission: 'report.financial', scope: 'now',
    about: 'Semua tagihan yang belum lunas saat ini, dari jatuh tempo paling lama.',
    filter: { label: 'Jenis', field: 'type', options: INVOICE_TYPES },
    charts: [
      { kind: 'rank', title: 'Lama keterlambatan bayar', by: (row) => aging(row), as: 'money', series: [measure('Belum dibayar', 'outstanding')] },
      { kind: 'rank', title: 'Penyewa dengan tagihan telat terbesar', by: (row) => (row.booking ?? row).guest?.fullName, as: 'money', series: [measure('Belum dibayar', 'outstanding')], only: (row) => (row.lateDays ?? 0) > 0 },
    ],
    columns: [
      { label: 'Jatuh tempo', as: 'day', value: (row) => row.dueDate }, { label: 'Telat (hari)', as: 'number', value: (row) => row.lateDays }, { label: 'Invoice', value: (row) => row.number },
      { label: 'Jenis', value: (row) => name(INVOICE_TYPES, row.type) }, bookingCode, guest, phone, unit, money('Total', 'total'), money('Terbayar', 'paidAmount'), money('Sisa', 'outstanding'),
    ],
    totals: [total('Sisa tagihan', 'outstanding'), { label: 'Sudah lewat jatuh tempo', as: 'money', value: (rows) => sum('outstanding')(rows.filter((row) => row.lateDays)) }],
  },
  {
    key: 'deposits', label: 'Deposit', permission: 'report.financial', scope: 'now',
    about: 'Posisi deposit tiap booking saat ini: diterima, dipotong, dikembalikan, dan yang masih disimpan.',
    filter: { label: 'Posisi', field: 'state', options: DEPOSIT_STATE },
    charts: [
      { kind: 'rank', title: 'Deposit yang masih disimpan menurut status', by: (row) => name(DEPOSIT_STATE, row.state), as: 'money', series: [measure('Disimpan', 'held')] },
      { kind: 'rank', title: 'Deposit disimpan, dipotong, dan dikembalikan', by: () => 'Semua booking', as: 'money', series: [measure('Disimpan', 'held'), measure('Dipotong', 'deducted', '--red'), measure('Dikembalikan', 'refunded', '--gry')] },
    ],
    columns: [
      bookingCode, guest, unit, { label: 'Posisi', value: (row) => name(DEPOSIT_STATE, row.state) }, money('Diterima', 'received'), money('Dipotong', 'deducted'), money('Dikembalikan', 'refunded'), money('Masih disimpan', 'held'),
      ...stay, phone, { label: 'Tgl. kembali', as: 'stamp', value: (row) => row.refundedAt },
      { label: 'Via', value: (row) => name(PAYMENT_METHODS, row.refundMethod) }, { label: 'Referensi', value: (row) => row.refundReference },
    ],
    totals: [
      total('Masih disimpan', 'held'), { label: 'Harus dikembalikan', as: 'money', value: (rows) => sum('held')(rows.filter((row) => row.state !== 'HELD')) },
      total('Sudah dikembalikan', 'refunded'), total('Dipotong', 'deducted'),
    ],
  },
  {
    key: 'penalties', label: 'Denda & biaya', permission: 'report.financial', scope: 'period',
    about: 'Tagihan denda dan biaya tambahan yang terbit pada periode ini, ditambah potongan deposit saat check-out.',
    filter: { label: 'Jenis', field: 'kind', options: PENALTY_KIND },
    charts: [
      { kind: 'trend', title: 'Denda dan biaya', at: (row) => row.date, as: 'money', series: [measure('Jumlah', 'amount', '--amb')] },
      { kind: 'rank', title: 'Menurut jenis denda atau biaya', by: (row) => name(PENALTY_KIND, row.kind), as: 'money', series: [measure('Terbayar', 'paid', '--grn'), measure('Belum dibayar', 'outstanding', '--red')] },
    ],
    columns: [
      { label: 'Tanggal', as: 'stamp', value: (row) => row.date }, { label: 'Jenis', value: (row) => name(PENALTY_KIND, row.kind) }, { label: 'Invoice', value: (row) => row.number },
      bookingCode, guest, unit, { label: 'Keterangan', value: (row) => row.reason }, money('Jumlah', 'amount'), money('Terbayar', 'paid'), money('Sisa', 'outstanding'),
      { label: 'Status', value: (row) => name(INVOICE_STATUS, row.invoiceStatus) },
    ],
    totals: [total('Total denda & biaya', 'amount'), total('Belum dibayar', 'outstanding')],
  },
  {
    key: 'refunds', label: 'Pengembalian deposit', permission: 'report.financial', scope: 'period',
    about: 'Pengembalian deposit yang diajukan pada periode ini beserta status dan bukti pembayarannya.',
    filter: { label: 'Status', field: 'refundStatus', options: DEPOSIT_STATUS },
    charts: [
      { kind: 'trend', title: 'Pengembalian deposit yang diajukan', at: (row) => row.createdAt, as: 'money', series: [measure('Jumlah', 'amount')] },
      { kind: 'rank', title: 'Menurut status', by: (row) => name(DEPOSIT_STATUS, row.refundStatus), as: 'money', series: [measure('Jumlah', 'amount')] },
    ],
    columns: [
      { label: 'Diajukan', as: 'stamp', value: (row) => row.createdAt }, bookingCode, guest, phone, unit, money('Jumlah', 'amount'),
      { label: 'Status', value: (row) => name(DEPOSIT_STATUS, row.refundStatus) }, { label: 'Dibayar', as: 'stamp', value: (row) => row.paidAt },
      { label: 'Via', value: (row) => name(PAYMENT_METHODS, row.method) }, { label: 'Referensi', value: (row) => row.reference }, { label: 'Petugas', value: (row) => row.paidBy },
      { label: 'Keterangan', value: (row) => row.reason },
    ],
    totals: [
      { label: 'Sudah dikembalikan', as: 'money', value: (rows) => sum('amount')(rows.filter((row) => row.refundStatus === 'PAID')) },
      { label: 'Masih diproses', as: 'money', value: (rows) => sum('amount')(rows.filter((row) => ['PENDING_APPROVAL', 'APPROVED'].includes(row.refundStatus ?? ''))) },
    ],
  },
  {
    key: 'expiring', label: 'Sewa akan berakhir', permission: 'report.operational', scope: 'period', upcoming: true,
    about: 'Sewa terkonfirmasi atau sedang berjalan yang berakhir pada periode ini. Hubungi penyewanya untuk perpanjangan atau persiapan check-out.',
    filter: { label: 'Status', field: 'status', options: { CONFIRMED: BOOKING_STATUS.CONFIRMED!, CHECKED_IN: BOOKING_STATUS.CHECKED_IN! } },
    charts: [
      { kind: 'trend', title: 'Sewa berakhir per tanggal', at: (row) => row.endDate },
      { kind: 'rank', title: 'Menurut jenis sewa', by: (row) => rentName(row) },
    ],
    columns: [
      { label: 'Berakhir', as: 'day', value: (row) => row.endDate }, { label: 'Sisa hari', as: 'number', value: (row) => row.daysLeft }, bookingCode, guest, phone, unit,
      { label: 'Mulai', as: 'day', value: (row) => row.startDate }, { label: 'Jenis sewa', value: (row) => rentName(row) }, status, money('Tagihan belum dibayar', 'outstanding'),
    ],
    totals: [total('Tagihan belum dibayar', 'outstanding')],
  },
  {
    key: 'occupancy', label: 'Status unit hari ini', permission: 'report.operational', scope: 'now',
    about: 'Status setiap unit hari ini: siapa yang menempati, sampai kapan, dan booking berikutnya.',
    filter: { label: 'Status', field: 'unitStatus', options: Object.fromEntries(Object.entries(UNIT_STATUS).map(([key, value]) => [key, value.label])) },
    charts: [
      { kind: 'rank', title: 'Unit dihuni dan kosong per tipe', by: (row) => row.unitType, series: [when('Dihuni', '--pri', (row) => row.unitStatus === 'OCCUPIED'), when('Kosong', '--blu', (row) => row.unitStatus === 'AVAILABLE'), when('Lainnya', '--gry', (row) => !['OCCUPIED', 'AVAILABLE'].includes(row.unitStatus ?? ''))] },
      { kind: 'rank', title: 'Status unit hari ini', by: (row) => UNIT_STATUS[row.unitStatus ?? '']?.label },
    ],
    columns: [
      { label: 'Unit', value: (row) => row.number }, { label: 'Tipe', value: (row) => row.unitType }, { label: 'Lokasi', value: (row) => row.location },
      { label: 'Status', value: (row) => UNIT_STATUS[row.unitStatus ?? '']?.label ?? row.unitStatus }, { label: 'Penghuni', value: (row) => row.guestName },
      { label: 'Sampai', as: 'day', value: (row) => row.until }, { label: 'Booking berikutnya', value: (row) => row.nextCode }, { label: 'Mulai', as: 'day', value: (row) => row.nextStart },
    ],
    totals: [
      { label: 'Unit dihuni', as: 'number', value: (rows) => rows.filter((row) => row.unitStatus === 'OCCUPIED').length },
      { label: 'Kosong, siap disewa', as: 'number', value: (rows) => rows.filter((row) => row.unitStatus === 'AVAILABLE').length },
      { label: 'Tingkat hunian (%)', as: 'number', value: (rows) => {
        const active = rows.filter((row) => row.operationalStatus !== 'INACTIVE').length;
        return active ? Math.round(rows.filter((row) => row.unitStatus === 'OCCUPIED').length / active * 1000) / 10 : 0;
      } },
    ],
  },
  {
    key: 'guests', label: 'Daftar penyewa', permission: 'report.operational', scope: 'now',
    about: 'Semua penyewa dengan jumlah sewa dan masa tinggalnya. Nomor identitas tidak ditampilkan.',
    filter: { label: 'Status', field: 'guestStatus', options: GUEST_STATUS },
    charts: [
      { kind: 'rank', title: 'Penyewa paling lama menginap', by: (row) => row.fullName, suffix: ' malam', series: [measure('Malam', 'nights')] },
      { kind: 'rank', title: 'Penyewa paling sering sewa', by: (row) => row.fullName, suffix: ' kali', series: [measure('Sewa', 'bookings')] },
    ],
    columns: [
      { label: 'Nama', value: (row) => row.fullName }, { label: 'Telepon', value: (row) => row.phone }, { label: 'Email', value: (row) => row.email },
      { label: 'Status', value: (row) => name(GUEST_STATUS, row.guestStatus) }, { label: 'Jumlah sewa', as: 'number', value: (row) => row.bookings },
      { label: 'Total malam', as: 'number', value: (row) => row.nights }, { label: 'Sewa terakhir sampai', as: 'day', value: (row) => row.lastStay },
      { label: 'Terdaftar', as: 'stamp', value: (row) => row.createdAt },
    ],
    totals: [total('Total sewa', 'bookings', 'number'), total('Total malam', 'nights', 'number')],
  },
  {
    key: 'visitors', label: 'Buku tamu', permission: 'report.operational', scope: 'period',
    about: 'Tamu yang berkunjung ke unit pada periode ini.',
    charts: [
      { kind: 'trend', title: 'Kunjungan tamu', at: (row) => row.arrivedAt },
      { kind: 'hours', title: 'Jam ramai tamu', at: (row) => row.arrivedAt },
      { kind: 'rank', title: 'Unit paling sering dikunjungi', by: (row) => unitNumber(row) },
      { kind: 'rank', title: 'Keperluan tamu', by: (row) => row.purpose },
    ],
    columns: [
      { label: 'Datang', as: 'stamp', value: (row) => row.arrivedAt }, { label: 'Pulang', as: 'stamp', value: (row) => row.departedAt },
      { label: 'Lama (menit)', as: 'number', value: (row) => row.minutes }, { label: 'Nama tamu', value: (row) => row.name }, unit,
      { label: 'Keperluan', value: (row) => row.purpose }, { label: 'Kendaraan', value: (row) => row.vehiclePlate },
    ],
    totals: [{ label: 'Masih di dalam', as: 'number', value: (rows) => rows.filter((row) => !row.departedAt).length }],
  },
  {
    key: 'maintenance', label: 'Maintenance', permission: 'report.operational', scope: 'period',
    about: 'Tiket perbaikan yang dibuat pada periode ini, dengan biaya dan petugasnya.',
    filter: { label: 'Status', field: 'ticketStatus', options: TICKET_STATUS },
    charts: [
      { kind: 'trend', title: 'Pekerjaan maintenance baru', at: (row) => row.createdAt, series: [when('Perbaikan', '--amb', (row) => row.source !== 'PREVENTIVE'), when('Perawatan rutin', '--pri', (row) => row.source === 'PREVENTIVE')] },
      { kind: 'rank', title: 'Kerusakan per kategori', by: (row) => name(MAINTENANCE_CATEGORIES, row.category ?? 'GENERAL') },
      { kind: 'rank', title: 'Biaya per kategori', by: (row) => name(MAINTENANCE_CATEGORIES, row.category ?? 'GENERAL'), as: 'money', series: [measure('Biaya', 'cost')] },
      { kind: 'rank', title: 'Unit / area paling sering rusak', by: (row) => unitNumber(row) ?? row.location, only: (row) => row.source !== 'PREVENTIVE' },
    ],
    columns: [
      { label: 'Dibuat', as: 'stamp', value: (row) => row.createdAt }, unit, { label: 'Area / aset', value: (row) => row.location },
      { label: 'Kategori', value: (row) => name(MAINTENANCE_CATEGORIES, row.category ?? 'GENERAL') },
      { label: 'Sumber', value: (row) => (row.source === 'PREVENTIVE' ? 'Perawatan rutin' : 'Perbaikan') }, { label: 'Jatuh tempo', as: 'day', value: (row) => row.scheduledFor },
      { label: 'Masalah', value: (row) => row.description },
      { label: 'Prioritas', value: (row) => name(PRIORITIES, row.priority) }, { label: 'Status', value: (row) => name(TICKET_STATUS, row.ticketStatus) },
      { label: 'Pelapor', value: (row) => row.reportedBy }, { label: 'Teknisi', value: (row) => row.assignedTo }, money('Biaya', 'cost'),
    ],
    totals: [total('Biaya perbaikan', 'cost'), { label: 'Perawatan rutin', as: 'number', value: (rows) => rows.filter((row) => row.source === 'PREVENTIVE').length }, { label: 'Belum ditutup', as: 'number', value: (rows) => rows.filter((row) => row.ticketStatus !== 'CLOSED').length }],
  },
  {
    key: 'complaints', label: 'Komplain', permission: 'report.operational', scope: 'period',
    about: 'Komplain yang dicatat pada periode ini: ketepatan waktu penanganan, komplain yang diteruskan ke atasan, lama penanganan, dan kepuasan pelapor.',
    filter: { label: 'Status', field: 'complaintStatus', options: COMPLAINT_STATUS },
    charts: [
      { kind: 'trend', title: 'Jumlah komplain baru', at: (row) => row.createdAt },
      { kind: 'rank', title: 'Komplain per kategori', by: (row) => name(COMPLAINT_CATEGORIES, row.category) },
      { kind: 'rank', title: 'Ketepatan waktu penanganan per petugas', by: (row) => row.assignedTo ?? 'Belum ditugaskan', series: SLA },
      { kind: 'rank', title: 'Unit paling sering komplain', by: (row) => unitNumber(row) },
    ],
    columns: [
      { label: 'Dicatat', as: 'stamp', value: (row) => row.createdAt }, { label: 'Nomor', value: (row) => row.code },
      { label: 'Kategori', value: (row) => name(COMPLAINT_CATEGORIES, row.category) }, { label: 'Prioritas', value: (row) => name(PRIORITIES, row.priority) },
      { label: 'Pelapor', value: (row) => row.reporterName }, unit, { label: 'Keluhan', value: (row) => row.description },
      { label: 'Status', value: (row) => name(COMPLAINT_STATUS, row.complaintStatus) }, { label: 'Petugas', value: (row) => row.assignedTo },
      { label: 'Lama (jam)', as: 'number', value: (row) => row.hours }, { label: 'Tepat waktu', value: (row) => (row.slaMet ? 'Ya' : 'Tidak') },
      { label: 'Diteruskan ke atasan', value: (row) => (row.escalated ? 'Ya' : '') }, { label: 'Rating', as: 'number', value: (row) => row.rating },
      { label: 'Dibuka ulang', as: 'number', value: (row) => row.reopened },
    ],
    totals: [
      { label: 'Belum selesai', as: 'number', value: (rows) => rows.filter((row) => row.complaintStatus !== 'RESOLVED').length },
      { label: 'Selesai tepat waktu', as: 'number', value: (rows) => rows.filter((row) => row.complaintStatus === 'RESOLVED' && row.slaMet).length },
      { label: 'Diteruskan ke atasan', as: 'number', value: (rows) => rows.filter((row) => row.escalated).length },
    ],
  },
  {
    key: 'incidents', label: 'Kejadian keamanan', permission: 'report.operational', scope: 'period',
    about: 'Kejadian keamanan pada periode ini: jenis, tingkat, kejadian darurat, dan lama sampai ditutup.',
    filter: { label: 'Status', field: 'incidentStatus', options: INCIDENT_STATUS },
    charts: [
      { kind: 'trend', title: 'Kejadian dari waktu ke waktu', at: (row) => row.createdAt },
      { kind: 'rank', title: 'Jenis kejadian', by: (row) => name(INCIDENT_TYPES, row.type) },
      { kind: 'hours', title: 'Jam kejadian paling sering', at: (row) => row.createdAt },
      { kind: 'rank', title: 'Lokasi paling sering', by: (row) => row.location },
    ],
    columns: [
      { label: 'Waktu', as: 'stamp', value: (row) => row.createdAt }, { label: 'Nomor', value: (row) => row.code },
      { label: 'Jenis', value: (row) => name(INCIDENT_TYPES, row.type) }, { label: 'Tingkat', value: (row) => name(SEVERITIES, row.severity), color: (row) => SEVERITY_COLORS[row.severity ?? ''] },
      { label: 'Darurat', value: (row) => (row.emergency ? 'Ya' : '') }, { label: 'Lokasi', value: (row) => row.location }, { label: 'Unit', value: (row) => row.unitNumber },
      { label: 'Uraian', value: (row) => row.description }, { label: 'Status', value: (row) => name(INCIDENT_STATUS, row.incidentStatus), color: (row) => INCIDENT_COLORS[row.incidentStatus ?? ''] },
      { label: 'Pelapor', value: (row) => row.reportedBy }, { label: 'Lama (jam)', as: 'number', value: (row) => row.hours },
    ],
    totals: [
      { label: 'Darurat', as: 'number', value: (rows) => rows.filter((row) => row.emergency).length },
      { label: 'Belum selesai', as: 'number', value: (rows) => rows.filter((row) => row.incidentStatus !== 'RESOLVED').length },
    ],
  },
  {
    key: 'patrol-scans', label: 'Hasil patroli per lokasi', permission: 'report.operational', scope: 'period',
    about: 'Setiap lokasi yang dipindai petugas (aman atau ada masalah) dan lokasi yang terlewat di ronde yang sudah selesai, untuk semua kategori aktivitas (keamanan, kebersihan, dan lainnya). Jeda = menit sejak lokasi sebelumnya; lokasi GPS ada bila HP petugas mengizinkan.',
    filter: { label: 'Hasil', field: 'scanCondition', options: SCAN_CONDITION },
    charts: [
      { kind: 'trend', title: 'Hasil patroli', at: (row) => row.createdAt, series: SCANS },
      { kind: 'rank', title: 'Lokasi yang perlu perhatian', note: 'Diurutkan dari yang paling sering bermasalah atau tidak dipindai', by: (row) => row.checkpointName, series: SCANS, sort: ([, issues = 0, missed = 0]) => issues + missed },
      { kind: 'rank', title: 'Hasil per kategori aktivitas', by: (row) => row.patrolType, series: SCANS },
      { kind: 'rank', title: 'Hasil per petugas', by: (row) => row.guard, series: SCANS },
      { kind: 'hours', title: 'Jam lokasi dipindai', note: 'Jam yang kosong berarti gedung tidak terpantau patroli', at: (row) => row.createdAt, only: (row) => row.scanCondition !== 'MISSED' },
    ],
    columns: [
      { label: 'Waktu', as: 'stamp', value: (row) => row.createdAt }, { label: 'Kategori', value: (row) => row.patrolType }, { label: 'Lokasi patroli', value: (row) => row.checkpointName }, { label: 'Keterangan lokasi', value: (row) => row.location },
      { label: 'Hasil', value: (row) => name(SCAN_CONDITION, row.scanCondition), color: (row) => SCAN_COLORS[row.scanCondition ?? ''] }, { label: 'Catatan', value: (row) => row.reason },
      { label: 'Petugas', value: (row) => row.guard }, { label: 'Ronde', value: (row) => row.code }, { label: 'Jeda (menit)', as: 'number', value: (row) => row.minutes },
      { label: 'Laporan kejadian', value: (row) => (row.incidentCode ? `${row.incidentCode} · ${name(INCIDENT_STATUS, row.incidentStatus)}` : null) },
      { label: 'Jarak (m)', as: 'number', value: (row) => row.distanceM }, { label: 'Posisi', value: (row) => (row.isFar ? 'Jauh dari lokasi' : row.distanceM != null ? 'Sesuai' : null), color: (row) => (row.isFar ? '--amb' : row.distanceM != null ? '--grn' : undefined) },
      { label: 'Lokasi GPS', as: 'map', value: (row) => row.position },
    ],
    totals: [
      { label: 'Aman', as: 'number', value: (rows) => rows.filter((row) => row.scanCondition === 'OK').length },
      { label: 'Ada masalah', as: 'number', value: (rows) => rows.filter((row) => row.scanCondition === 'ISSUE').length },
      { label: 'Tidak dipindai', as: 'number', value: (rows) => rows.filter((row) => row.scanCondition === 'MISSED').length },
      { label: 'Masalah tanpa laporan kejadian', as: 'number', value: (rows) => rows.filter((row) => row.scanCondition === 'ISSUE' && !row.incidentCode).length },
      { label: 'Dipindai jauh dari lokasi', as: 'number', value: (rows) => rows.filter((row) => row.isFar).length },
      { label: 'Dipindai tanpa GPS', as: 'number', value: (rows) => rows.filter((row) => row.scanCondition !== 'MISSED' && !row.position).length },
    ],
  },
  {
    key: 'patrol-slots', label: 'Jadwal patroli', permission: 'report.operational', scope: 'period',
    about: 'Setiap jam patroli yang dijadwalkan: dijalankan atau terlewat, siapa yang menjalankan, telat berapa menit, dan seberapa lengkap lokasinya.',
    filter: { label: 'Status', field: 'slotStatus', options: { DONE: SLOT_STATUS.DONE!, MISSED: SLOT_STATUS.MISSED!, PENDING: SLOT_STATUS.PENDING! } },
    charts: [
      { kind: 'trend', title: 'Jadwal terlaksana dan terlewat', at: (row) => row.createdAt, series: SLOTS },
      { kind: 'rank', title: 'Dijalankan atau terlewat per jadwal', by: (row) => row.name, series: SLOTS },
      { kind: 'hours', title: 'Jam patroli yang terlewat', at: (row) => row.createdAt, only: (row) => row.slotStatus === 'MISSED' },
    ],
    columns: [
      { label: 'Jadwal', as: 'stamp', value: (row) => row.createdAt }, { label: 'Nama jadwal', value: (row) => row.name }, { label: 'Kategori', value: (row) => row.patrolType }, { label: 'Status', value: (row) => name(SLOT_STATUS, row.slotStatus), color: (row) => SLOT_COLORS[row.slotStatus ?? ''] },
      { label: 'Petugas', value: (row) => row.guard }, { label: 'Ronde', value: (row) => row.code }, { label: 'Mulai', as: 'stamp', value: (row) => row.arrivedAt }, { label: 'Telat (menit)', as: 'number', value: (row) => row.minutes },
      { label: 'Lokasi dipindai', as: 'number', value: (row) => row.scanned }, { label: 'Total lokasi', as: 'number', value: (row) => row.checkpointTotal }, { label: 'Lokasi dipindai (%)', as: 'number', value: (row) => row.coverage },
    ],
    totals: [
      { label: 'Terlaksana', as: 'number', value: (rows) => rows.filter((row) => row.slotStatus === 'DONE').length },
      { label: 'Terlewat', as: 'number', value: (rows) => rows.filter((row) => row.slotStatus === 'MISSED').length },
      { label: 'Jadwal dijalankan (%)', as: 'number', value: (rows) => { const closed = rows.filter((row) => row.slotStatus !== 'PENDING'); return closed.length ? Math.round(closed.filter((row) => row.slotStatus === 'DONE').length / closed.length * 100) : 0; } },
    ],
  },
  {
    key: 'assets', label: 'Daftar aset', permission: 'report.operational', scope: 'now',
    about: 'Semua aset saat ini. Nilai buku dihitung dengan penyusutan garis lurus dari tanggal beli; aset tanpa masa manfaat tidak disusutkan, dan aset yang dihapuskan bernilai nol.',
    filter: { label: 'Kategori', field: 'assetCategory', options: ASSET_CATEGORIES },
    charts: [
      { kind: 'rank', title: 'Nilai aset setelah penyusutan per kategori', by: (row) => name(ASSET_CATEGORIES, row.assetCategory), as: 'money', series: [measure('Nilai buku', 'bookValue')], only: (row) => row.assetStatus === 'ACTIVE' },
      { kind: 'rank', title: 'Kondisi aset', by: (row) => name(CONDITIONS, row.condition), only: (row) => row.assetStatus === 'ACTIVE' },
      { kind: 'rank', title: 'Biaya perbaikan tertinggi', by: (row) => row.name, as: 'money', series: [measure('Biaya', 'cost')], only: (row) => (row.cost ?? 0) > 0 },
      { kind: 'rank', title: 'Aset paling sering diperbaiki', by: (row) => row.name, series: [measure('Tiket', 'tickets')], only: (row) => (row.tickets ?? 0) > 0 },
    ],
    columns: [
      { label: 'Nomor', value: (row) => row.code }, { label: 'Aset', value: (row) => row.name }, { label: 'Kategori', value: (row) => name(ASSET_CATEGORIES, row.assetCategory) }, { label: 'Lokasi', value: (row) => row.location },
      { label: 'Kondisi', value: (row) => name(CONDITIONS, row.condition), color: (row) => CONDITION_COLORS[row.condition ?? ''] }, { label: 'Status', value: (row) => name(ASSET_STATUS, row.assetStatus) },
      { label: 'Dibeli', as: 'day', value: (row) => row.date }, money('Harga beli', 'amount'), money('Penyusutan', 'depreciation'), money('Nilai buku', 'bookValue'), { label: 'Garansi sampai', as: 'day', value: (row) => row.until },
      { label: 'Tiket', as: 'number', value: (row) => row.tickets }, money('Biaya perbaikan', 'cost'), { label: 'Terakhir dicek', as: 'stamp', value: (row) => row.resolvedAt },
    ],
    totals: [total('Nilai perolehan', 'amount'), total('Nilai setelah penyusutan', 'bookValue'), total('Biaya perbaikan', 'cost')],
  },
  {
    key: 'patrols', label: 'Daftar patroli', permission: 'report.operational', scope: 'period',
    about: 'Ronde patroli pada periode ini: berapa lokasi yang dipindai dari seluruh lokasi aktif, dan temuan masalah.',
    charts: [
      { kind: 'trend', title: 'Jumlah patroli', at: (row) => row.createdAt },
      { kind: 'rank', title: 'Patroli per petugas', by: (row) => row.guard, series: [when('Lengkap', '--grn', (row) => (row.coverage ?? 0) >= 100), when('Tidak lengkap', '--red', (row) => (row.coverage ?? 0) < 100)] },
      { kind: 'hours', title: 'Jam mulai ronde', at: (row) => row.createdAt },
    ],
    columns: [
      { label: 'Mulai', as: 'stamp', value: (row) => row.createdAt }, { label: 'Ronde', value: (row) => row.code }, { label: 'Kategori', value: (row) => row.patrolType }, { label: 'Petugas', value: (row) => row.guard },
      { label: 'Lokasi dipindai', as: 'number', value: (row) => row.scanned }, { label: 'Total lokasi', as: 'number', value: (row) => row.checkpointTotal },
      { label: 'Lokasi dipindai (%)', as: 'number', value: (row) => row.coverage }, { label: 'Temuan', as: 'number', value: (row) => row.issues },
      { label: 'Durasi (menit)', as: 'number', value: (row) => row.minutes }, { label: 'Catatan', value: (row) => row.reason },
    ],
    totals: [
      { label: 'Temuan', as: 'number', value: (rows) => rows.reduce((sum, row) => sum + (row.issues ?? 0), 0) },
      { label: 'Ronde tidak lengkap', as: 'number', value: (rows) => rows.filter((row) => (row.coverage ?? 0) < 100).length },
    ],
  },
  {
    key: 'staff', label: 'Kinerja petugas', permission: 'report.operational', scope: 'period',
    about: 'Apa yang dikerjakan tiap petugas pada periode: transaksi resepsionis, komplain yang diselesaikan (dan ketepatan waktu penanganan), tiket maintenance yang diselesaikan, serta patroli dan log pos jaga. Rating = rata-rata rating komplain yang ditangani.',
    charts: [
      { kind: 'rank', title: 'Jumlah pekerjaan yang dicatat per petugas', note: 'Dihitung dari log aktivitas', by: (row) => row.name, series: [measure('Pekerjaan', 'actions')] },
      { kind: 'rank', title: 'Resepsionis', by: (row) => row.name, series: [measure('Check-in', 'checkIns'), measure('Check-out', 'checkOuts', '--gry'), measure('Pembayaran', 'payments', '--blu')] },
      { kind: 'rank', title: 'Komplain diselesaikan', by: (row) => row.name, series: [measure('Tepat waktu', 'complaintsOnTime', '--grn'), { label: 'Terlambat', color: '--red', value: (row) => (row.complaintsResolved ?? 0) - (row.complaintsOnTime ?? 0) }] },
      { kind: 'rank', title: 'Tiket maintenance', by: (row) => row.name, series: [measure('Selesai', 'ticketsCompleted', '--grn'), measure('Belum selesai', 'ticketsOpen', '--amb')] },
      { kind: 'rank', title: 'Patroli dan pos jaga', by: (row) => row.name, series: [measure('Patroli', 'patrols', '--vio'), measure('Catatan pos jaga', 'gateLogs', '--blu')] },
    ],
    columns: [
      { label: 'Petugas', value: (row) => `${row.name}${row.isActive ? '' : ' (nonaktif)'}` }, { label: 'Role', value: (row) => row.roles },
      { label: 'Booking', as: 'number', value: (row) => row.bookings }, { label: 'Check-in', as: 'number', value: (row) => row.checkIns }, { label: 'Check-out', as: 'number', value: (row) => row.checkOuts },
      { label: 'Pembayaran', as: 'number', value: (row) => row.payments }, { label: 'Tamu', as: 'number', value: (row) => row.visitors }, { label: 'Paket', as: 'number', value: (row) => row.parcels },
      { label: 'Komplain selesai', as: 'number', value: (row) => row.complaintsResolved },
      { label: 'Tepat waktu', value: (row) => (row.complaintsResolved ? `${Math.round((row.complaintsOnTime ?? 0) / row.complaintsResolved * 100)}%` : '—') },
      { label: 'Rating', value: (row) => (row.rating ? `${row.rating} (${row.ratings})` : '—') },
      { label: 'Tiket selesai', as: 'number', value: (row) => row.ticketsCompleted }, { label: 'Jam/tiket', value: (row) => (row.ticketHours ?? '—') },
      { label: 'Tiket terbuka', as: 'number', value: (row) => row.ticketsOpen },
      { label: 'Patroli', as: 'number', value: (row) => row.patrols }, { label: 'Lokasi dipindai', value: (row) => (row.patrolCoverage !== null && row.patrolCoverage !== undefined ? `${row.patrolCoverage}%` : '—') },
      { label: 'Log pos jaga', as: 'number', value: (row) => row.gateLogs }, { label: 'Kejadian', as: 'number', value: (row) => row.incidents },
      { label: 'Total aksi', as: 'number', value: (row) => row.actions },
    ],
    totals: [
      { label: 'Check-in & check-out', as: 'number', value: (rows) => rows.reduce((sum, row) => sum + (row.checkIns ?? 0) + (row.checkOuts ?? 0), 0) },
      { label: 'Komplain selesai', as: 'number', value: (rows) => rows.reduce((sum, row) => sum + (row.complaintsResolved ?? 0), 0) },
      { label: 'Tiket selesai', as: 'number', value: (rows) => rows.reduce((sum, row) => sum + (row.ticketsCompleted ?? 0), 0) },
      { label: 'Ronde patroli', as: 'number', value: (rows) => rows.reduce((sum, row) => sum + (row.patrols ?? 0), 0) },
    ],
  },
  {
    key: 'parking', label: 'Parkir', permission: 'report.financial', scope: 'period',
    about: 'Kendaraan yang keluar pada periode ini (lama parkir, member, biaya) dan pembayaran langganan parkir bulanan.',
    filter: { label: 'Jenis', field: 'kind', options: { TICKET: 'Tiket harian', SUBSCRIPTION: 'Langganan' } },
    charts: [
      { kind: 'trend', title: 'Pendapatan parkir', at: (row) => row.createdAt, as: 'money', series: [{ label: 'Tiket harian', color: '--pri', value: (row) => (row.kind === 'TICKET' ? row.amount ?? 0 : 0) }, { label: 'Langganan', color: '--blu', value: (row) => (row.kind === 'SUBSCRIPTION' ? row.amount ?? 0 : 0) }] },
      { kind: 'hours', title: 'Jam kendaraan keluar', at: (row) => row.createdAt, only: (row) => row.kind === 'TICKET' },
      { kind: 'rank', title: 'Jenis kendaraan', by: (row) => (row.type === 'CAR' ? 'Mobil' : row.type === 'MOTORCYCLE' ? 'Motor' : row.type), only: (row) => row.kind === 'TICKET' },
    ],
    columns: [
      { label: 'Waktu', as: 'stamp', value: (row) => row.createdAt }, { label: 'Jenis', value: (row) => (row.kind === 'TICKET' ? 'Tiket harian' : 'Langganan') },
      { label: 'Nomor', value: (row) => row.code }, { label: 'Plat', value: (row) => row.vehiclePlate },
      { label: 'Kendaraan', value: (row) => (row.type === 'CAR' ? 'Mobil' : row.type === 'MOTORCYCLE' ? 'Motor' : row.type) },
      { label: 'Lama (menit)', as: 'number', value: (row) => row.minutes }, { label: 'Keterangan', value: (row) => row.description },
      { label: 'Metode', value: (row) => name(PAYMENT_METHODS, row.method) }, { label: 'Kwitansi', value: (row) => row.receiptNumber },
      { label: 'Jumlah', as: 'money', value: (row) => row.amount },
    ],
    totals: [
      { label: 'Pendapatan tiket', as: 'money', value: (rows) => rows.filter((row) => row.kind === 'TICKET').reduce((sum, row) => sum + (row.amount ?? 0), 0) },
      { label: 'Pendapatan langganan', as: 'money', value: (rows) => rows.filter((row) => row.kind === 'SUBSCRIPTION').reduce((sum, row) => sum + (row.amount ?? 0), 0) },
      { label: 'Kendaraan keluar', as: 'number', value: (rows) => rows.filter((row) => row.kind === 'TICKET').length },
    ],
  },
  {
    key: 'cashflow', label: 'Arus kas', permission: 'report.financial', scope: 'period',
    about: 'Semua uang masuk (pembayaran sewa yang sah, iuran gedung) dan keluar (pengeluaran, pengembalian deposit) pada periode. Transaksi yang dibatalkan tidak dihitung.',
    filter: { label: 'Arah', field: 'flow', options: CASH_FLOW },
    charts: [
      { kind: 'trend', title: 'Arus kas', at: (row) => row.date, as: 'money', series: FLOWS },
      { kind: 'rank', title: 'Sumber uang masuk', by: (row) => row.category, as: 'money', series: [measure('Masuk', 'amount')], only: (row) => row.flow === 'IN' },
      { kind: 'rank', title: 'Penggunaan uang keluar', by: (row) => row.category, as: 'money', series: [measure('Keluar', 'amount', '--amb')], only: (row) => row.flow === 'OUT' },
    ],
    columns: [
      { label: 'Tanggal', as: 'day', value: (row) => row.date }, { label: 'Kategori', value: (row) => `${name(CASH_FLOW, row.flow)} · ${row.category}` }, { label: 'Keterangan', value: (row) => row.description },
      { label: 'Metode', value: (row) => name(PAYMENT_METHODS, row.method) }, { label: 'Referensi', value: (row) => row.reference },
      { label: 'Jumlah (− keluar)', as: 'money', value: (row) => (row.flow === 'OUT' ? -(row.amount ?? 0) : row.amount) },
    ],
    totals: [
      { label: 'Uang masuk', as: 'money', value: (rows) => rows.reduce((total, row) => total + (row.flow === 'IN' ? row.amount ?? 0 : 0), 0) },
      { label: 'Uang keluar', as: 'money', value: (rows) => rows.reduce((total, row) => total + (row.flow === 'OUT' ? row.amount ?? 0 : 0), 0) },
      { label: 'Uang masuk dikurangi keluar', as: 'money', value: (rows) => rows.reduce((total, row) => total + (row.flow === 'IN' ? 1 : -1) * (row.amount ?? 0), 0) },
    ],
  },
  {
    key: 'expenses', label: 'Pengeluaran', permission: 'report.financial', scope: 'period',
    about: 'Pengeluaran menurut tanggalnya, termasuk yang dibatalkan (tidak ikut dijumlah).',
    filter: { label: 'Kategori', field: 'category', options: EXPENSE_CATEGORIES },
    charts: [
      { kind: 'trend', title: 'Pengeluaran dari waktu ke waktu', at: (row) => row.date, as: 'money', series: [measure('Pengeluaran', 'amount')], only: (row) => row.expenseStatus === 'POSTED' },
      { kind: 'rank', title: 'Pengeluaran per kategori', by: (row) => name(EXPENSE_CATEGORIES, row.category), as: 'money', series: [measure('Pengeluaran', 'amount')], only: (row) => row.expenseStatus === 'POSTED' },
      { kind: 'rank', title: 'Vendor terbesar', by: (row) => row.vendor, as: 'money', series: [measure('Pengeluaran', 'amount')], only: (row) => row.expenseStatus === 'POSTED' },
    ],
    columns: [
      { label: 'Tanggal', as: 'day', value: (row) => row.date }, { label: 'Nomor', value: (row) => row.number },
      { label: 'Kategori', value: (row) => name(EXPENSE_CATEGORIES, row.category) }, { label: 'Keterangan', value: (row) => row.description },
      { label: 'Vendor', value: (row) => row.vendor }, { label: 'Properti', value: (row) => row.propertyName ?? 'Umum' },
      { label: 'Metode', value: (row) => name(PAYMENT_METHODS, row.method) }, { label: 'Status', value: (row) => name(EXPENSE_STATUS, row.expenseStatus) },
      { label: 'Dicatat oleh', value: (row) => row.createdBy }, money('Jumlah', 'amount'),
    ],
    totals: [{ label: 'Total pengeluaran', as: 'money', value: (rows) => rows.reduce((total, row) => total + (row.expenseStatus === 'POSTED' ? row.amount ?? 0 : 0), 0) }],
  },
  {
    key: 'building-invoices', label: 'Tagihan iuran', permission: 'report.financial', scope: 'period',
    about: 'Tagihan iuran & utilitas ke pemilik unit yang terbit pada periode ini, dengan pembayaran dan sisanya.',
    filter: { label: 'Status', field: 'invoiceStatus', options: BILL_STATUS },
    charts: [
      { kind: 'rank', title: 'Iuran dibayar dan belum dibayar per bulan', by: (row) => (row.period ? monthLabel(row.period) : 'Manual'), as: 'money', series: [measure('Dibayar', 'paidAmount', '--grn'), measure('Belum dibayar', 'outstanding', '--red')], only: (row) => row.invoiceStatus !== 'CANCELLED' },
    ],
    columns: [
      { label: 'Terbit', as: 'day', value: (row) => row.date }, { label: 'Nomor', value: (row) => row.number }, { label: 'Unit', value: (row) => row.unitNumber },
      { label: 'Pemilik', value: (row) => row.ownerName }, { label: 'Periode', value: (row) => (row.period ? monthLabel(row.period) : 'Manual') },
      { label: 'Jatuh tempo', as: 'day', value: (row) => row.dueDate }, { label: 'Status', value: (row) => name(BILL_STATUS, row.invoiceStatus) },
      money('Tagihan', 'total'), money('Dibayar', 'paidAmount'), money('Sisa', 'outstanding'),
    ],
    totals: [
      { label: 'Ditagih', as: 'money', value: (rows) => rows.reduce((total, row) => total + (row.invoiceStatus === 'CANCELLED' ? 0 : row.total ?? 0), 0) },
      { label: 'Dibayar', as: 'money', value: (rows) => rows.reduce((total, row) => total + (row.invoiceStatus === 'CANCELLED' ? 0 : row.paidAmount ?? 0), 0) },
      total('Sisa', 'outstanding'),
    ],
  },
  {
    key: 'building-arrears', label: 'Iuran belum dibayar', permission: 'report.financial', scope: 'now',
    about: 'Tagihan iuran yang belum lunas saat ini, diurutkan dari jatuh tempo terlama.',
    charts: [
      { kind: 'rank', title: 'Lama keterlambatan bayar iuran', by: (row) => aging(row), as: 'money', series: [measure('Belum dibayar', 'outstanding')] },
      { kind: 'rank', title: 'Pemilik dengan iuran belum dibayar terbesar', by: (row) => row.ownerName, as: 'money', series: [measure('Belum dibayar', 'outstanding')] },
    ],
    columns: [
      { label: 'Nomor', value: (row) => row.number }, { label: 'Unit', value: (row) => row.unitNumber }, { label: 'Pemilik', value: (row) => row.ownerName },
      { label: 'Telepon', value: (row) => row.phone }, { label: 'Periode', value: (row) => (row.period ? monthLabel(row.period) : 'Manual') },
      { label: 'Jatuh tempo', as: 'day', value: (row) => row.dueDate }, { label: 'Telat (hari)', as: 'number', value: (row) => row.lateDays || null },
      money('Tagihan', 'total'), money('Sisa', 'outstanding'),
    ],
    totals: [total('Total belum dibayar', 'outstanding'), { label: 'Lewat jatuh tempo', as: 'money', value: (rows) => rows.reduce((sum, row) => sum + ((row.lateDays ?? 0) > 0 ? row.outstanding ?? 0 : 0), 0) }],
  },
  {
    key: 'facilities', label: 'Reservasi fasilitas', permission: 'report.operational', scope: 'period',
    about: 'Reservasi fasilitas yang waktunya jatuh pada periode ini: pemakaian, orang yang masuk, yang lewat jam, biaya, dan pembatalan.',
    filter: { label: 'Status', field: 'reservationStatus', options: RESERVATION_STATUS },
    charts: [
      { kind: 'trend', title: 'Reservasi yang jadi dipakai', at: (row) => row.date, only: (row) => row.reservationStatus === 'CONFIRMED' || row.reservationStatus === 'COMPLETED' },
      { kind: 'rank', title: 'Fasilitas paling sering dipakai', by: (row) => row.facilityName, suffix: ' jam', series: [measure('Jam pakai', 'hours')], only: (row) => row.reservationStatus === 'CONFIRMED' || row.reservationStatus === 'COMPLETED' },
      { kind: 'rank', title: 'Fasilitas paling sering lewat jam', by: (row) => row.facilityName, suffix: ' kali', only: (row) => !!row.overtimeMinutes },
      { kind: 'rank', title: 'Pendapatan per fasilitas', by: (row) => row.facilityName, as: 'money', series: [{ label: 'Pendapatan', color: '--pri', value: (row) => (row.paid ?? 0) - (row.refunded ?? 0) }] },
    ],
    columns: [
      { label: 'Tanggal', as: 'day', value: (row) => row.date }, { label: 'Jam', value: (row) => row.time }, { label: 'Nomor', value: (row) => row.code },
      { label: 'Fasilitas', value: (row) => row.facilityName }, { label: 'Pemesan', value: (row) => row.reserverName }, { label: 'Unit', value: (row) => row.unitNumber },
      { label: 'Orang', as: 'number', value: (row) => row.participants }, { label: 'Jam pakai', as: 'number', value: (row) => row.hours },
      { label: 'Orang masuk', as: 'number', value: (row) => row.entered }, { label: 'Masuk', as: 'stamp', value: (row) => row.enteredAt }, { label: 'Keluar terakhir', as: 'stamp', value: (row) => row.exitedAt },
      { label: 'Lewat jam (menit)', as: 'number', value: (row) => row.overtimeMinutes },
      { label: 'Status', value: (row) => name(RESERVATION_STATUS, row.reservationStatus) }, { label: 'Keterangan', value: (row) => row.reason },
      money('Biaya', 'fee'), money('Dibayar', 'paid'), money('Dikembalikan', 'refunded'),
    ],
    totals: [
      { label: 'Reservasi dipakai', as: 'number', value: (rows) => rows.filter((row) => row.reservationStatus === 'CONFIRMED' || row.reservationStatus === 'COMPLETED').length },
      total('Orang masuk', 'entered', 'number'), { label: 'Reservasi lewat jam', as: 'number', value: (rows) => rows.filter((row) => row.overtimeMinutes).length },
      { label: 'Jam terpakai', as: 'number', value: (rows) => rows.reduce((sum, row) => sum + (row.reservationStatus === 'CONFIRMED' || row.reservationStatus === 'COMPLETED' ? row.hours ?? 0 : 0), 0) },
      { label: 'Pendapatan bersih', as: 'money', value: (rows) => rows.reduce((sum, row) => sum + (row.paid ?? 0) - (row.refunded ?? 0), 0) },
    ],
  },
  operational('bookings', 'Semua booking', 'Semua booking yang mulai pada periode ini, apa pun statusnya. Maksimal 500 baris terbaru.'),
  operational('check-ins', 'Check-in', 'Penyewa yang sudah masuk, menurut tanggal mulai sewa. Maksimal 500 baris terbaru.'),
  operational('check-outs', 'Check-out', 'Penyewa yang sudah keluar, menurut tanggal selesai sewa. Maksimal 500 baris terbaru.', 'endDate'),
];

/** Grafik ke-`index` milik satu laporan, untuk dipakai ulang di luar halaman laporan. */
export const reportChart = (key: string, index: number) => DETAIL_REPORTS.find((report) => report.key === key)!.charts![index]!;

/** Kelompok laporan; masing-masing tampil di menu kerjanya (?tab=laporan), lihat MOVED di /laporan/[page]. */
export const REPORT_PAGES: Record<string, { title: string; subtitle: string; keys: string[] }> = {
  sewa: { title: 'Laporan bayar sewa', subtitle: 'Siapa yang sudah bayar sewa, siapa yang belum, dan siapa yang telat.', keys: ['rent-payments'] },
  keuangan: { title: 'Laporan keuangan', subtitle: 'Uang masuk, tagihan belum dibayar, deposit, denda, dan pengembaliannya.', keys: ['transactions', 'receivables', 'deposits', 'penalties', 'refunds'] },
  booking: { title: 'Laporan booking', subtitle: 'Booking baru, semua booking, check-in, check-out, dan sewa yang akan berakhir.', keys: ['sold', 'bookings', 'check-ins', 'check-outs', 'expiring'] },
  unit: { title: 'Laporan hunian unit', subtitle: 'Status unit hari ini dan kinerja tiap unit pada periode.', keys: ['occupancy', 'units'] },
  penyewa: { title: 'Laporan penyewa', subtitle: 'Daftar penyewa beserta sewa dan kontaknya.', keys: ['guests'] },
  tamu: { title: 'Laporan tamu', subtitle: 'Riwayat kunjungan tamu.', keys: ['visitors'] },
  maintenance: { title: 'Laporan maintenance', subtitle: 'Tiket perbaikan, status, dan biayanya.', keys: ['maintenance'] },
  'keuangan-gedung': { title: 'Arus kas & keuangan gedung', subtitle: 'Uang masuk dan keluar, pengeluaran, tagihan iuran ke pemilik, dan tunggakannya.', keys: ['cashflow', 'expenses', 'building-invoices', 'building-arrears'] },
  fasilitas: { title: 'Laporan fasilitas', subtitle: 'Pemakaian fasilitas, biaya, dan pembatalan reservasi.', keys: ['facilities'] },
  parkir: { title: 'Laporan parkir', subtitle: 'Pendapatan tiket parkir harian dan langganan bulanan.', keys: ['parking'] },
  kinerja: { title: 'Kinerja petugas', subtitle: 'Produktivitas resepsionis, teknisi, dan satpam per periode.', keys: ['staff'] },
  patroli: { title: 'Laporan patroli', subtitle: 'Lokasi mana yang aman, bermasalah, atau terlewat, dan seberapa lengkap rondenya.', keys: ['patrol-scans', 'patrol-slots', 'patrols'] },
  aset: { title: 'Laporan aset', subtitle: 'Nilai, penyusutan, kondisi, garansi, dan biaya perbaikan setiap aset gedung.', keys: ['assets'] },
  keamanan: { title: 'Laporan keamanan', subtitle: 'Kejadian keamanan: jenis, tingkat, lokasi, dan penyelesaiannya.', keys: ['incidents'] },
  komplain: { title: 'Laporan komplain & helpdesk', subtitle: 'Jumlah komplain, ketepatan waktu penanganan, komplain yang diteruskan ke atasan, dan kepuasan pelapor.', keys: ['complaints'] },
};
