export interface Asset {
  id: string; propertyId: string; code: string; tagCode: string; name: string; category: string; unitId: string | null; unitNumber: string | null; location: string;
  brand: string | null; model: string | null; serialNo: string | null; vendor: string | null; custodian: string | null; notes: string | null;
  purchaseDate: string | null; purchasePrice: number; usefulLifeMonths: number | null; salvageValue: number; bookValue: number; warrantyUntil: string | null; warranty: string;
  condition: string; status: string; disposedAt: string | null; disposalMethod: string | null; disposalValue: number | null; disposalReason: string | null; lastCheckedAt: string | null;
  source: string; fundedBy: string; book: string; accumulated: number;
}
export interface AssetDetail extends Asset {
  lastCheckedByName: string | null; maintenanceCost: number;
  depreciation: { period: string; amount: number; accumulated: number; bookValue: number }[];
  events: { id: string; type: string; fromValue: string | null; toValue: string | null; note: string | null; createdAt: string; createdByName: string | null }[];
  tickets: { id: string; description: string; status: string; priority: string; cost: number; createdAt: string; scheduleId: string | null }[];
  schedules: { id: string; title: string; nextDueDate: string; intervalValue: number; intervalUnit: string }[];
}
export interface AssetSummary { count: number; purchase: number; bookValue: number; problem: number; warrantySoon: number }
export interface AssetOption { id: string; code: string; name: string; location: string; category: string }
export interface AuditItem {
  id: string; assetId: string; result: string; expectedLocation: string; actualLocation: string | null; condition: string | null; note: string | null; checkedAt: string | null; checkedByName: string | null;
  asset: { id: string; code: string; name: string; category: string };
}
export interface AssetAudit { id: string; code: string; propertyId: string; status: string; notes: string | null; startedAt: string; finishedAt: string | null; startedByName: string | null; finishedByName: string | null; items: AuditItem[] }
export interface AuditRow { id: string; code: string; status: string; startedAt: string; finishedAt: string | null; startedByName: string | null; notes: string | null; total: number; pending: number; found: number; misplaced: number; missing: number }
