export interface Period { from: string; to: string }

/** Tanggal hari ini (YYYY-MM-DD) di timezone perusahaan. */
export const todayIn = (timeZone = 'Asia/Jakarta') =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const shiftDate = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Periode bawaan laporan: 30 hari sampai hari ini. Pengguna mengubahnya lewat tanggal dari/sampai. */
export const defaultPeriod = (today: string): Period => ({ from: shiftDate(today, -29), to: today });
