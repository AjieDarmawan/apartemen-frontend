import type { Price } from '../properties/types';

export interface UnitRow {
  id: string; number: string; block: string | null; propertyId: string;
  tower: { id: string; code: string; name: string }; floor: number;
  unitType: { id: string; name: string; bedrooms: number; bathrooms: number; capacity: number };
  areaM2: number; operationalStatus: 'READY' | 'CLEANING' | 'MAINTENANCE' | 'INACTIVE'; status: string;
  currentBooking: { id: string; code: string; guestName: string; endDate: string } | null;
  nextBooking: { id: string; code: string; status: string; startDate: string; endDate: string } | null;
}
export interface UnitDetail extends UnitRow {
  floorId: string; notes: string | null; ownPricing: boolean; upcoming: Price[];
  pricing: { daily: number; weekly: number; monthly: number; deposit: number; source: string } | null;
  history: { id: string; code: string; status: string; rentType: string; startDate: string; endDate: string; guestName: string }[];
}
export interface UnitsMeta { today: string; total: number; counts: Record<string, number> }
