export const PROJECT_STATUS: Record<string, string> = {
  DRAFT: 'Draf', PENDING_APPROVAL: 'Menunggu persetujuan', APPROVED: 'Siap dimulai', IN_PROGRESS: 'Dikerjakan', COMPLETED: 'Selesai', CAPITALIZED: 'Sudah jadi aset', CLOSED: 'Ditutup', CANCELLED: 'Dibatalkan',
};
export const PROJECT_COLORS: Record<string, string> = { DRAFT: '--gry', PENDING_APPROVAL: '--amb', APPROVED: '--blu', IN_PROGRESS: '--vio', COMPLETED: '--grn', CAPITALIZED: '--grn', CLOSED: '--gry', CANCELLED: '--gry' };
export const PROJECT_TYPES: Record<string, string> = { RENOVATION: 'Renovasi', FIT_OUT: 'Isi & tata ruang (fit-out)', MAJOR_REPAIR: 'Perbaikan besar', CAPEX_OTHER: 'Lainnya' };
export const TREATMENTS: Record<string, string> = { CAPITALIZE: 'Menjadi aset, lalu disusutkan', EXPENSE: 'Langsung menjadi beban' };
export const BUDGET_CATEGORIES: Record<string, string> = { MATERIAL: 'Material', LABOR: 'Upah tukang', CONTRACTOR: 'Borongan kontraktor', FURNITURE: 'Furnitur', ELECTRONIC: 'Elektronik', PERMIT: 'Izin', OTHER: 'Lainnya' };
export const CHANGE_STATUS: Record<string, string> = { PENDING: 'Menunggu persetujuan', APPROVED: 'Disetujui', REJECTED: 'Ditolak' };
export const CHANGE_COLORS: Record<string, string> = { PENDING: '--amb', APPROVED: '--grn', REJECTED: '--red' };

export interface Project {
  id: string; number: string; name: string; propertyId: string; propertyName: string | null; unitId: string | null; unitNumber: string | null; area: string | null; type: string; treatment: string; fundedBy: string; chargeToOwner: boolean; book: string;
  contractorVendorId: string | null; plannedStart: string; plannedEnd: string; actualStart: string | null; actualEnd: string | null; blockUnit: boolean; retentionPct: number; maintenanceDays: number; notes: string | null;
  budgetTotal: number; progressPct: number; status: string; statusNote: string | null; createdBy: string; approvedBy: string | null; spent: number; cip: number; committed: number; late?: boolean;
}
export interface ProjectDetail extends Project {
  contractorName: string | null; users: Record<string, string>;
  budgetLines: { id: string; category: string; description: string; amount: number }[];
  changes: { id: string; oldTotal: number; newTotal: number; reason: string; status: string; createdBy: string; decisionNote: string | null; createdAt: string }[];
  updates: { id: string; progressPct: number; note: string; createdBy: string; createdAt: string }[];
  costs: { date: string; sourceType: string; sourceId: string; memo: string; detail: string | null; amount: number }[];
  orders: { id: string; number: string; vendorName: string; total: number; status: string }[];
  bills: { id: string; number: string; vendorName: string; billDate: string; total: number; paidAmount: number; retentionAmount: number; retentionPaid: number; retentionDueDate: string | null; status: string }[];
  advances: { id: string; number: string; vendorName: string; amount: number; paymentDate: string }[];
  assets: { id: string; code: string; name: string; category: string; purchasePrice: number; status: string }[];
}
