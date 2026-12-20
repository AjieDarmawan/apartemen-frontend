export const SCHEMES: Record<string, string> = {
  REVENUE_SHARE_NET: 'Bagi hasil setelah biaya', REVENUE_SHARE_GROSS: 'Bagi hasil dari pendapatan', MANAGEMENT_FEE: 'Fee pengelolaan', FIXED_RENT: 'Sewa tetap per bulan',
};
export const SCHEME_NOTES: Record<string, string> = {
  REVENUE_SHARE_NET: 'Pendapatan dikurangi biaya yang disepakati, lalu dibagi menurut persen.', REVENUE_SHARE_GROSS: 'Pendapatan langsung dibagi menurut persen. Semua biaya ditanggung operator.',
  MANAGEMENT_FEE: 'Pemilik menerima semua sisa setelah biaya dan fee pengelolaan.', FIXED_RENT: 'Pemilik menerima jumlah yang sama tiap bulan, terisi atau kosong.',
};
export const DEDUCTIBLES: Record<string, string> = {
  UNIT_MAINTENANCE: 'Pemeliharaan unit', AMENITIES: 'Amenities & linen', OTA_COMMISSION: 'Komisi agen / OTA', UTILITIES: 'Listrik & air', IPL: 'IPL & utilitas unit',
  FURNITURE_DEPRECIATION: 'Penyusutan furnitur & renovasi', ALLOCATED_COSTS: 'Biaya bersama yang dialokasikan', BAD_DEBT: 'Piutang tak tertagih',
};
export const AGREEMENT_STATUS: Record<string, string> = { DRAFT: 'Draf', ACTIVE: 'Berlaku', ENDED: 'Berakhir', CANCELLED: 'Dibuang' };
export const AGREEMENT_COLORS: Record<string, string> = { DRAFT: '--amb', ACTIVE: '--grn', ENDED: '--gry', CANCELLED: '--gry' };
export const STATEMENT_STATUS: Record<string, string> = { DRAFT: 'Draf', REVIEWED: 'Menunggu persetujuan', APPROVED: 'Siap dibayar', PAID: 'Selesai', VOIDED: 'Dibatalkan' };
export const STATEMENT_COLORS: Record<string, string> = { DRAFT: '--gry', REVIEWED: '--amb', APPROVED: '--blu', PAID: '--grn', VOIDED: '--gry' };
export const CHARGE_STATUS: Record<string, string> = { OPEN: 'Belum lunas', OFFSET: 'Dipotong dari bagi hasil', PAID: 'Dibayar pemilik', WAIVED: 'Dihapuskan', CANCELLED: 'Dibatalkan' };
export const CHARGE_COLORS: Record<string, string> = { OPEN: '--amb', OFFSET: '--grn', PAID: '--grn', WAIVED: '--gry', CANCELLED: '--gry' };
export const SETTLEMENTS: Record<string, string> = { OFFSET: 'Dipotong dari bagi hasil', PAYMENT: 'Dibayar pemilik', WAIVE: 'Dihapuskan' };

export interface Terms {
  unitId: string; ownerId: string; scheme: string; ownerPctBp: number | null; managementFeeBp: number | null; fixedMonthly: number | null; minGuaranteeMonthly: number; revenueBase: string; deductibles: string[];
  iplPaidBy: string; offsetBuildingBills: boolean; ownerUseNightsPerYear: number | null; payoutBankName: string | null; payoutAccount: string | null; payoutHolder: string | null; whtCodeId: string | null; startDate: string; endDate: string | null; notes: string | null;
}
export interface Agreement extends Terms { id: string; number: string; status: string; unitNumber: string; ownerName: string; endReason: string | null }
export interface AgreementDetail extends Agreement {
  createdByName: string | null; approvedByName: string | null; whtName: string | null; statements: { id: string; number: string; period: string; netPayable: number; status: string }[];
}
export interface Amounts {
  nightsSold: number; nightsAvailable: number; nightsOwnerUse: number; revenue: number; deductions: number; shareBase: number; managementFee: number; ownerShare: number; guaranteeTopup: number; adjustments: number; wht: number;
  carriedIn: number; carriedOffset: number; offsetOwnerCharges: number; offsetBuilding: number; netPayable: number; carriedOut: number; billed: number;
}
export interface Statement extends Amounts { id: string; number: string; period: string; fromDate: string; toDate: string; unitNumber: string; ownerName: string; status: string; scheme: string; agreementNumber: string }
export interface StatementLine {
  id: string; kind: 'REVENUE' | 'DEDUCTION' | 'OFFSET' | 'ADJUSTMENT'; category: string | null; forPeriod: string | null; description: string; amount: number; createdByName: string | null; buildingInvoiceId: string | null;
  journals: { entryId: string; number: string; date: string; memo: string; amount: number }[];
}
export interface StatementDetail extends Omit<Statement, 'scheme' | 'agreementNumber'> {
  agreement: Agreement; payout: { id: string; number: string; payoutDate: string; reference: string | null } | null; lines: StatementLine[]; voidReason: string | null;
  reviewedBy: string | null; reviewedByName: string | null; approvedByName: string | null; voidedByName: string | null;
}

/** "70% pemilik", "fee 20%", "Rp 5.000.000 / bulan". */
export const shareText = (row: Pick<Terms, 'scheme' | 'ownerPctBp' | 'managementFeeBp' | 'fixedMonthly'>) =>
  row.scheme === 'FIXED_RENT' ? `Rp ${(row.fixedMonthly ?? 0).toLocaleString('id-ID')} / bulan` : row.scheme === 'MANAGEMENT_FEE' ? `fee ${pct(row.managementFeeBp)}` : `${pct(row.ownerPctBp)} untuk pemilik`;
export const pct = (bp: number | null) => `${((bp ?? 0) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
