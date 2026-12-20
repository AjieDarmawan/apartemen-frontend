'use client';

import { useState } from 'react';
import { ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { parseCsv, parseDate, parseMoney } from '@/lib/csvRead';
import { fd, rp } from '@/lib/format';

type Field = 'date' | 'description' | 'reference' | 'amount' | 'mark' | 'debit' | 'credit' | 'balance';
type Columns = Record<Field, number>;
const FIELDS: [Field, string, RegExp][] = [
  ['date', 'Tanggal', /tanggal|tgl|date/i], ['description', 'Keterangan', /keterangan|uraian|deskripsi|description|remark|berita/i], ['reference', 'No. referensi', /ref/i],
  ['amount', 'Jumlah', /jumlah|nominal|mutasi|amount/i], ['mark', 'Penanda DB/CR', /^(db\/?cr|d\/?k|d\/?c|tipe|jenis|type|dk)$/i],
  ['debit', 'Debit (uang keluar)', /debit|debet|keluar|withdrawal/i], ['credit', 'Kredit (uang masuk)', /kredit|credit|masuk|deposit/i], ['balance', 'Saldo', /saldo|balance/i],
];

/** Baris judul: baris pertama yang memuat tanggal dan jumlah (bank sering menaruh info rekening di atasnya). */
function detect(rows: string[][]) {
  const find = (row: string[]) => Object.fromEntries(FIELDS.map(([key, , pattern]) => [key, row.findIndex((cell) => pattern.test(cell))])) as Columns;
  const at = rows.findIndex((row) => { const c = find(row); return row.length > 2 && c.date >= 0 && (c.amount >= 0 || (c.debit >= 0 && c.credit >= 0)); });
  const header = Math.max(at, 0);
  const columns = find(rows[header] ?? []);
  if (columns.debit >= 0 && columns.credit >= 0 && columns.debit !== columns.credit) columns.amount = columns.mark = -1; else columns.debit = columns.credit = -1;
  // Penanda CR/DB kadang ada di kolom tanpa judul di sebelah jumlah.
  if (columns.amount >= 0 && columns.mark < 0) columns.mark = rows[header + 1]?.findIndex((cell) => /^(cr|db|dr|k|d)$/i.test(cell)) ?? -1;
  return { header, columns };
}

function readRows(rows: string[][], header: number, columns: Columns, year: number) {
  const body = rows.slice(header + 1);
  const cell = (row: string[], key: Field) => row[columns[key]] ?? '';
  // Angka tengah di atas 12 berarti berkasnya bulan/hari/tahun.
  const monthFirst = body.some((row) => { const parts = /^'?\d{1,2}[/.-](\d{1,2})\b/.exec(cell(row, 'date')); return parts && Number(parts[1]) > 12; });
  const lines: { date: string; description: string; reference?: string; amount: number; balance?: number }[] = [];
  let skipped = 0;
  for (const row of body) {
    const date = parseDate(cell(row, 'date'), { monthFirst, year });
    let value: number | null;
    if (columns.debit >= 0 || columns.credit >= 0) value = Math.abs(parseMoney(cell(row, 'credit')) ?? 0) - Math.abs(parseMoney(cell(row, 'debit')) ?? 0);
    else { value = parseMoney(cell(row, 'amount')); const mark = cell(row, 'mark'); if (value !== null && mark) value = /^(d|k(eluar)?$)/i.test(mark) && !/^k$/i.test(mark) ? -Math.abs(value) : Math.abs(value); }
    if (!date || !value) { skipped++; continue; }
    const balance = columns.balance >= 0 ? parseMoney(cell(row, 'balance')) : null;
    lines.push({ date, description: cell(row, 'description').slice(0, 300), reference: cell(row, 'reference').slice(0, 120) || undefined, amount: value, balance: balance ?? undefined });
  }
  // Sebagian bank mengurutkan dari yang terbaru; urutan menentukan saldo akhir hari.
  return { lines: lines.length > 1 && lines[0]!.date > lines.at(-1)!.date ? lines.reverse() : lines, skipped };
}

/** Unggah mutasi bank (CSV): kolom ditebak, bisa dikoreksi, dan hasilnya terlihat sebelum disimpan. */
export function BankImport({ account, year: startYear, onClose }: { account: { id: string; name: string }; year: number; onClose: (range?: { from: string; to: string }) => void }) {
  const toast = useToast();
  const [file, setFile] = useState<{ name: string; rows: string[][] }>();
  const [header, setHeader] = useState(0);
  const [columns, setColumns] = useState<Columns>();
  const [year, setYear] = useState(startYear);
  const [problem, setProblem] = useState('');
  const save = useWrite((lines: object[]) => post<{ imported: number; skipped: number; matched: number }>('/accounting/bank-statements/import', { cashAccountId: account.id, lines }), ({ data }) => {
    toast(`${data.imported} mutasi masuk, ${data.matched} langsung cocok${data.skipped ? `, ${data.skipped} sudah pernah diimpor` : ''}`);
    onClose({ from: parsed!.lines[0]!.date, to: parsed!.lines.at(-1)!.date });
  });
  const pick = async (picked?: File) => {
    setProblem(''); save.reset();
    if (!picked) return;
    if (/\.(xlsx?|pdf)$/i.test(picked.name)) { setFile(undefined); setProblem('Berkasnya harus CSV. Untuk Excel: buka, lalu Simpan sebagai CSV.'); return; }
    const rows = parseCsv(await picked.text());
    if (rows.length < 2) { setFile(undefined); setProblem('Berkas ini kosong atau bukan CSV.'); return; }
    const found = detect(rows);
    setFile({ name: picked.name, rows }); setHeader(found.header); setColumns(found.columns);
  };
  const parsed = file && columns && columns.date >= 0 && (columns.amount >= 0 || columns.debit >= 0 || columns.credit >= 0) ? readRows(file.rows, header, columns, year) : undefined;
  const titles = file?.rows[header] ?? [];
  const sum = (sign: 1 | -1) => parsed?.lines.reduce((total, line) => total + (Math.sign(line.amount) === sign ? line.amount : 0), 0) ?? 0;
  const last = parsed?.lines.at(-1);
  return <Modal wide open title={`Impor mutasi ${account.name}`} description="Unduh mutasi dalam bentuk CSV dari internet banking. Mutasi yang sudah pernah diimpor dilewati otomatis." onClose={() => { if (!save.isPending) onClose(); }}>
    <div className="form-grid space-y-4">
      <label>Berkas CSV<input type="file" accept=".csv,.txt,text/csv" onChange={(event) => void pick(event.target.files?.[0])} /></label>
      {problem && <p className="text-sm text-[var(--red)]" role="alert">{problem}</p>}
      {file && columns && <>
        <div className="list-filters">
          <label>Baris judul<select value={header} onChange={(event) => setHeader(Number(event.target.value))}>{file.rows.slice(0, 30).map((row, i) => <option key={i} value={i}>{i + 1}: {row.filter(Boolean).join(' | ').slice(0, 60)}</option>)}</select></label>
          {FIELDS.map(([key, label]) => <label key={key}>{label}<select value={columns[key]} onChange={(event) => setColumns({ ...columns, [key]: Number(event.target.value) })}><option value={-1}>–</option>{Array.from({ length: Math.max(titles.length, file.rows[header + 1]?.length ?? 0) }, (_, i) => <option key={i} value={i}>{titles[i] || `Kolom ${i + 1}`}</option>)}</select></label>)}
          <label>Tahun, bila tidak tertulis<input type="number" min={2000} max={2100} value={year} onChange={(event) => setYear(Number(event.target.value))} /></label>
        </div>
        {!parsed ? <p className="text-sm text-muted">Pilih kolom tanggal dan jumlah (atau debit dan kredit).</p> : <>
          <p><b>{parsed.lines.length} mutasi terbaca</b>{last && <> · {fd(parsed.lines[0]!.date, true)} – {fd(last.date, true)} · masuk {rp(sum(1))} · keluar {rp(-sum(-1))}{last.balance !== undefined && <> · saldo akhir {rp(last.balance)}</>}</>}{parsed.skipped > 0 && <span className="text-muted"> · {parsed.skipped} baris tanpa tanggal atau jumlah dilewati</span>}</p>
          <DataTable rows={parsed.lines.slice(0, 8).map((line, i) => ({ ...line, id: String(i) }))} empty="Tidak ada mutasi yang terbaca. Periksa pilihan kolomnya." columns={[
            { label: 'Tanggal', render: (row) => fd(row.date, true) }, { label: 'Keterangan', render: (row) => <>{row.description}{row.reference && <p className="text-xs text-muted">{row.reference}</p>}</> },
            { label: 'Masuk', render: (row) => row.amount > 0 && rp(row.amount) }, { label: 'Keluar', render: (row) => row.amount < 0 && rp(-row.amount) }, { label: 'Saldo', render: (row) => row.balance !== undefined && rp(row.balance) },
          ]} />
          {parsed.lines.length > 8 && <p className="text-sm text-muted">Delapan baris pertama. Pastikan kolom masuk dan keluar tidak terbalik.</p>}
          {parsed.lines.length > 3000 && <p className="text-sm text-[var(--red)]">Maksimal 3.000 mutasi sekali impor. Unduh per bulan.</p>}
        </>}
      </>}
      {Boolean(save.error) && <ErrorState error={save.error} />}
      <div className="flex justify-end"><button className="btn p" disabled={!parsed?.lines.length || parsed.lines.length > 3000 || save.isPending} aria-busy={save.isPending} onClick={() => save.mutate(parsed!.lines)}>Impor mutasi</button></div>
    </div>
  </Modal>;
}
