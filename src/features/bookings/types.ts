export type Booking = {
  id: string;
  code: string;
  status: string;
  startDate: string;
  endDate: string;
  version: number;
  total: number;
  rentType: string;
  rentalName?: string | null; // kosong = periode khusus
  guestId: string;
  unitId: string;
  unit: { number: string };
  guest: { fullName: string };
};

export type Guest = { id: string; fullName: string; status: string; phone: string; email?: string; address?: string; notes?: string };
export type Unit = { id: string; number: string; status: string; propertyId: string; unitType: { id: string; name: string } };
export type Quote = {
  endDate: string;
  nights: number;
  subtotal: number;
  discount: number;
  additionalCharges: number;
  deposit: number;
  total: number;
  available: boolean;
  reason: string | null;
  approvalRequired: boolean;
  downPayment: number; // 0 = harus lunas
};

export const BOOKING_STATUS: Record<string, string> = {
  DRAFT: 'Draft', PENDING: 'Butuh persetujuan', AWAITING_PAYMENT: 'Menunggu pembayaran',
  CONFIRMED: 'Terkonfirmasi', CHECKED_IN: 'Check-in', CHECKED_OUT: 'Check-out',
  COMPLETED: 'Selesai', CANCELLED: 'Dibatalkan', EXPIRED: 'Kedaluwarsa',
};
export const BOOKING_COLORS: Record<string, string> = {
  DRAFT: '--gry', PENDING: '--vio', AWAITING_PAYMENT: '--amb', CONFIRMED: '--blu', CHECKED_IN: '--grn',
  CHECKED_OUT: '--cya', COMPLETED: '--gry', CANCELLED: '--red', EXPIRED: '--red',
};
export const RENT_TYPES: Record<string, string> = { DAILY: 'Harian', WEEKLY: 'Mingguan', MONTHLY: 'Bulanan', CUSTOM: 'Periode khusus' };
export const rentName = (row: { rentType?: string; rentalName?: string | null }) => row.rentalName ?? RENT_TYPES[row.rentType ?? ''] ?? row.rentType ?? '';
export const RENT_UNITS: Record<string, string> = { DAILY: 'malam', WEEKLY: 'minggu', MONTHLY: 'bulan', CUSTOM: 'malam' };

export type DetailPayment = {
  id: string; amount: number; method: string; reference: string; proof: string; status: string;
  recordedBy: string; verifiedBy: string | null; verifiedAt: string | null; receiptNumber: string | null; reason: string | null; createdAt: string;
};
export type DetailInvoice = {
  id: string; number: string; type: string; description: string | null; total: number; paidAmount: number; creditedAmount: number;
  dueDate: string; status: string; createdAt: string; payments: DetailPayment[];
};
export type DepositEntry = { id: string; type: string; amount: number; status: string; reason: string; createdAt: string; method: string | null; reference: string | null; paidAt: string | null; paidBy: string | null };
export type InspectionRecord = { name: string; condition: 'GOOD' | 'DAMAGED' | 'MISSING'; charge: number };
export type StayRecord = {
  id: string; type: 'CHECKIN' | 'CHECKOUT'; actorId: string; createdAt: string;
  details: {
    items?: InspectionRecord[]; keysCount?: number; accessCard?: string; identityVerified?: boolean;
    lateHours?: number; cleaning?: number; keysReturned?: boolean; cardReturned?: boolean; nextStatus?: string;
    penalty?: number; deduction?: number; refund?: number;
  };
};
export type Company = {
  code: string; name: string; address: string | null; city: string | null; phone: string | null; email: string | null;
  picName: string | null; taxId: string | null; paymentInstructions: string | null; timezone: string; logoUrl: string | null;
  /** Tulisan di bawah struk; kosong = "Terima kasih". */
  receiptFooter: string;
};

export type BookingDetail = Booking & {
  rentType: string; quantity: number; subtotal: number; discount: number; additionalCharges: number; depositAmount: number; downPaymentAmount: number;
  occupantsCount: number; notes: string | null; createdBy: string | null; createdAt: string; holdExpiresAt: string | null;
  unit: { id: string; number: string; operationalStatus: string; unitType: { name: string }; floor: { label: string; tower: { name: string; property: { name: string; address: string | null } } } };
  guest: { id: string; fullName: string; phone: string; email: string | null; address: string | null; idType: string; idNumberLast4: string | null };
  contract: { status: string; signedBy: string | null; signedAt: string | null } | null;
  extensions: { id: string; fromDate: string; toDate: string; quantity: number; subtotal: number; discount: number; total: number; notes: string | null; invoiceId: string | null; createdBy: string; createdAt: string }[];
  company: Company;
  stays: StayRecord[];
  invoices: DetailInvoice[] | null; // null = tidak punya izin invoice.view
  deposits: { entries: DepositEntry[]; balance: number } | null; // null = tidak punya izin deposit.refund.approve
  users: Record<string, string>;
  paymentTerms: {
    downPayment: number; rentDepositTotal: number; rentDepositPaid: number; satisfied: boolean;
    verifiedPaid: number; pendingPayments: number;
    checkinRule: 'FULL' | 'DOWN_PAYMENT'; cancelPolicy: 'BLOCK' | 'FORFEIT' | 'REFUND' | 'CHOOSE';
  };
};
