import { RENT_UNITS } from '@/features/bookings/types';

export interface RentalType { id: string; name: string; basis: 'DAILY' | 'WEEKLY' | 'MONTHLY'; length: number; isActive: boolean; bookings: number }
export interface PriceItem { rentalTypeId: string; name: string; isActive: boolean; price: number; deposit: number }
export interface Sheet { source: 'UNIT' | 'FLOOR' | 'TOWER' | 'UNIT_TYPE'; effectiveFrom: string; items: PriceItem[] }
/** own = harga dipasang di tingkat ini sendiri; selain itu ikut tingkat di atasnya. */
export interface Priced { own: boolean; sheet: Sheet | null; upcoming: Sheet[] }
export type PriceTarget = { unitId: string } | { unitTypeId: string; towerId?: string; floorId?: string };
export interface PriceTree {
  id: string; name: string;
  unitTypes: ({ id: string; name: string; areaM2: number; capacity: number } & Priced)[];
  towers: {
    id: string; name: string; prices: ({ unitTypeId: string } & Priced)[];
    floors: { id: string; label: string; prices: ({ unitTypeId: string } & Priced)[]; units: ({ id: string; number: string; unitTypeId: string; areaM2: number } & Priced)[] }[];
  }[];
}

export const SOURCE: Record<Sheet['source'], string> = { UNIT: 'Harga khusus unit', FLOOR: 'Ikut harga lantai', TOWER: 'Ikut harga tower', UNIT_TYPE: 'Ikut harga dasar' };
export const lengthOf = ({ basis, length }: Pick<RentalType, 'basis' | 'length'>) => `${length} ${RENT_UNITS[basis]}`;
