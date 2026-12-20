export type Cell = string | number | null | undefined;
/** Satu baris tabel laporan. Baris berisi satu sel = judul bagian; baris yang sel pertamanya kosong = jumlah/subtotal. */
export type Row = Cell[];
export const isTitle = (row: Row) => row.length === 1;
export const isTotal = (row: Row) => row.length > 1 && (row[0] === '' || row[0] === 'Total');

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!)
  // Karakter kendali tidak sah di XML.
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const column = (index: number): string => (index < 26 ? '' : column(Math.floor(index / 26) - 1)) + String.fromCharCode(65 + (index % 26));

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (bytes: Uint8Array) => { let c = 0xffffffff; for (const byte of bytes) c = CRC[(c ^ byte) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Arsip ZIP tanpa kompresi; cukup untuk berkas Excel kecil dan tidak perlu pustaka tambahan. */
function zip(files: [string, string][]) {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  const record = (signature: number, fields: [number, 2 | 4][], name: Uint8Array) => {
    const out = new Uint8Array(4 + fields.reduce((sum, [, size]) => sum + size, 0) + name.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, signature, true);
    let at = 4;
    for (const [value, size] of fields) { if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true); at += size; }
    out.set(name, at);
    return out;
  };
  for (const [path, content] of files) {
    const name = encoder.encode(path);
    const data = encoder.encode(content);
    // Versi 2.0, nama UTF-8, tanpa kompresi, tanggal 1 Jan 1980.
    const shared: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    const local = record(0x04034b50, shared, name);
    central.push(record(0x02014b50, [[20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]], name));
    parts.push(local, data);
    offset += local.length + data.length;
  }
  const size = central.reduce((sum, row) => sum + row.length, 0);
  return new Blob([...parts, ...central, record(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2]], new Uint8Array())], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/** Unduh satu tabel sebagai berkas Excel (.xlsx): angka tetap angka, judul dan jumlah dicetak tebal. */
export function downloadXlsx(fileName: string, heading: string[], head: Row, rows: Row[]) {
  const all: { row: Row; bold: boolean }[] = [...heading.map((text) => ({ row: [text], bold: true })), { row: [], bold: false }, { row: head, bold: true }, ...rows.map((row) => ({ row, bold: isTitle(row) || isTotal(row) }))];
  const widths = head.map((_, i) => Math.min(60, Math.max(10, ...[head, ...rows].filter((row) => row.length > 1).map((row) => String(typeof row[i] === 'number' ? row[i].toLocaleString('id-ID') : row[i] ?? '').length + 2))));
  const cell = (value: Cell, ref: string, bold: boolean) => {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number') return `<c r="${ref}" s="${bold ? 3 : 1}"><v>${value}</v></c>`;
    return `<c r="${ref}" t="inlineStr" s="${bold ? 2 : 0}"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
  };
  const sheet = all.map(({ row, bold }, y) => `<row r="${y + 1}">${row.map((value, x) => cell(value, `${column(x)}${y + 1}`, bold)).join('')}</row>`).join('');
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pack = 'http://schemas.openxmlformats.org/package/2006';
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const blob = zip([
    ['[Content_Types].xml', `${xml}<Types xmlns="${pack}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`],
    ['_rels/.rels', `${xml}<Relationships xmlns="${pack}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${xml}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Laporan" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${xml}<Relationships xmlns="${pack}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${xml}<styleSheet xmlns="${main}"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;(#,##0);&quot;-&quot;"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/><xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${xml}<worksheet xmlns="${main}"><cols>${widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData>${sheet}</sheetData></worksheet>`],
  ]);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
