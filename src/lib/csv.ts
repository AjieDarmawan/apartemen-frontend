type Cell = string | number | null | undefined;

const encode = (cell: Cell) => {
  if (typeof cell === 'number') return String(cell);
  // Teks yang diawali = + - @ bisa dijalankan Excel sebagai rumus; awali dengan kutip agar tetap teks.
  const text = (cell ?? '').replace(/^(?=[=+\-@\t\r])/, "'");
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** Unduh CSV untuk Excel Indonesia: pemisah titik koma dan BOM UTF-8. */
export function downloadCsv(fileName: string, rows: Cell[][]) {
  const blob = new Blob(['﻿' + rows.map((row) => row.map(encode).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
