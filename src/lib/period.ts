export interface Period { from: string; to: string }
export interface PeriodPreset extends Period { label: string }

/** Tanggal hari ini (YYYY-MM-DD) di timezone perusahaan. */
export const todayIn = (timeZone = 'Asia/Jakarta') =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const shiftDate = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

const monthStart = (date: string) => date.slice(0, 8) + '01';
const monthEnd = (date: string) => shiftDate(monthStart(shiftDate(monthStart(date), 32)), -1);

/** Periode untuk data yang sudah terjadi (pembayaran, tiket, laporan). */
export function pastPresets(today: string): PeriodPreset[] {
  const lastMonth = shiftDate(monthStart(today), -1);
  return [
    { label: 'Hari ini', from: today, to: today },
    { label: '7 hari', from: shiftDate(today, -6), to: today },
    { label: '30 hari', from: shiftDate(today, -29), to: today },
    { label: 'Bulan ini', from: monthStart(today), to: today },
    { label: 'Bulan lalu', from: monthStart(lastMonth), to: lastMonth },
    { label: 'Tahun ini', from: today.slice(0, 4) + '-01-01', to: today },
  ];
}
/** Periode untuk jadwal (booking, check-in, check-out). */
export function schedulePresets(today: string): PeriodPreset[] {
  const nextMonth = shiftDate(monthEnd(today), 1);
  return [
    { label: 'Hari ini', from: today, to: today },
    { label: 'Besok', from: shiftDate(today, 1), to: shiftDate(today, 1) },
    { label: '7 hari ke depan', from: today, to: shiftDate(today, 6) },
    { label: 'Bulan ini', from: monthStart(today), to: monthEnd(today) },
    { label: 'Bulan depan', from: nextMonth, to: monthEnd(nextMonth) },
    { label: 'Bulan lalu', from: monthStart(shiftDate(monthStart(today), -1)), to: shiftDate(monthStart(today), -1) },
  ];
}
