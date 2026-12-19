'use client';

import { useResource } from '@/components/Workspace';
import { PAYMENT_METHODS } from './labels';

export type StaffSettings = { paymentMethods: string[]; webPopup: boolean };

/** Aturan perusahaan yang berlaku untuk semua petugas (diatur admin di Pengaturan). */
export function useStaffSettings(enabled = true) {
  return useResource<StaffSettings>('/settings/staff', enabled);
}

/**
 * Metode penerimaan uang yang dipakai perusahaan, mis. tanpa tunai. `picked` = pilihan petugas; bila metodenya dimatikan,
 * yang dipakai metode pertama yang aktif.
 */
export function useReceiveMethods(picked: string) {
  const { data } = useStaffSettings();
  const allowed = data?.paymentMethods ?? Object.keys(PAYMENT_METHODS);
  const methods = Object.entries(PAYMENT_METHODS).filter(([value]) => allowed.includes(value));
  return { methods, method: allowed.includes(picked) ? picked : methods[0]?.[0] ?? picked };
}
