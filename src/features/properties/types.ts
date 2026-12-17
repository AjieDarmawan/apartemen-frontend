export type Floor = { id: string; label: string; unitCount: number };
export type Tower = { id: string; name: string; code: string; floors: Floor[] };
export type UnitType = { id: string; name: string; capacity: number; areaM2: number; bedrooms: number; bathrooms: number; unitCount: number };
export type Property = { id: string; name: string; code: string; address?: string | null; isActive: boolean; towers: Tower[]; unitTypes: UnitType[] };
