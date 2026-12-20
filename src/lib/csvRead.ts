/** Baca CSV (koma, titik koma, atau tab; tanda kutip boleh). Pemisah ditebak dari isi. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const sample = clean.split(/\r?\n/).slice(0, 30).map((line) => line.replace(/"[^"]*"/g, ''));
  const delimiter = [',', ';', '\t'].map((mark) => ({ mark, n: Math.max(...sample.map((line) => line.split(mark).length)) })).sort((a, b) => b.n - a.n)[0]!.mark;
  const rows: string[][] = [];
  let [row, cell, quoted]: [string[], string, boolean] = [[], '', false];
  const endRow = () => { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; };
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i]!;
    if (quoted) { if (char !== '"') cell += char; else if (clean[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (char === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (char === delimiter) { row.push(cell.trim()); cell = ''; }
    else if (char === '\n') endRow();
    else if (char !== '\r') cell += char;
  }
  endRow();
  return rows;
}

/** Angka rupiah gaya Indonesia (1.000.000,00) maupun Inggris (1,000,000.00), dengan minus, kurung, atau penanda DB/CR. `null` bila bukan angka. */
export function parseMoney(raw: string): number | null {
  const text = raw.trim();
  const body = text.replace(/\b(rp|idr|cr|db|dr|k|d)\b\.?/gi, '').replace(/[\s'()+-]/g, '');
  if (!/^\d[\d.,]*$/.test(body)) return null;
  // Dua digit atau satu digit setelah pemisah terakhir = sen; tiga digit = ribuan.
  const cents = /[.,](\d{1,2})$/.exec(body);
  const value = Math.round(Number(`${(cents ? body.slice(0, cents.index) : body).replace(/[.,]/g, '')}.${cents?.[1] ?? 0}`));
  return /^\s*-|-\s*$|^\(.*\)$|\b(db|dr|d)\b/i.test(text) ? -value : value;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
const ENGLISH: Record<string, number> = { may: 5, aug: 8, oct: 10, dec: 12, ags: 8 };

/** Tanggal mutasi jadi YYYY-MM-DD. `monthFirst` untuk berkas bulan/hari/tahun; `year` dipakai bila tahunnya tidak ditulis. */
export function parseDate(raw: string, { monthFirst = false, year }: { monthFirst?: boolean; year: number }): string | null {
  const parts = raw.trim().replace(/^'/, '').split(/[T ](?=\d{1,2}:\d{2})/)[0]!.split(/[\s/.-]+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return null;
  const monthOf = (text: string) => /^\d+$/.test(text) ? Number(text) : MONTHS.indexOf(text.slice(0, 3).toLowerCase()) + 1 || ENGLISH[text.slice(0, 3).toLowerCase()] || 0;
  const [a, b, c] = parts as [string, string, string | undefined];
  const [y, m, d] = a.length === 4 ? [Number(a), monthOf(b), Number(c)] : monthFirst ? [Number(c ?? year), monthOf(a), Number(b)] : [Number(c ?? year), monthOf(b), Number(a)];
  const full = y < 100 ? 2000 + y : y;
  const date = new Date(Date.UTC(full, m - 1, d));
  return full >= 2000 && full <= 2100 && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
}
