import { useResource } from '@/components/Workspace';

export interface TaxCode { id: string; code: string; name: string; kind: 'VAT_OUT' | 'VAT_IN' | 'WHT_23' | 'WHT_4_2'; rateBp: number; dppRatioBp: number; isActive: boolean }
export interface TaxSettings { isPkp: boolean; npwp: string; rentTaxCodeId: string | null; buildingTaxCodeId: string | null; buildingTaxKinds: string[] }
export type AllowancePct = Record<'current' | 'd30' | 'd60' | 'd90' | 'over90', number>;
export const useTaxCodes = (enabled = true) => useResource<{ codes: TaxCode[]; tax: TaxSettings; allowancePct: AllowancePct }>('/accounting/tax-codes', enabled);

const rate = (code: TaxCode) => (code.rateBp * code.dppRatioBp) / 100_000_000;
/** PPN yang sudah termasuk di `amount`. Sama dengan hitungan server. */
export const includedTax = (amount: number, code?: TaxCode) => (code ? Math.round((amount * rate(code)) / (1 + rate(code))) : 0);
/** PPh dari dasar pengenaannya. */
export const taxOn = (base: number, code?: TaxCode) => (code ? Math.round(base * rate(code)) : 0);
export const percent = (bp: number) => `${(bp / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
