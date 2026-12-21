'use client';

import { usePrint } from '@/features/print/usePrint';
import { useAuth } from '@/lib/auth';
import { downloadXlsx, isTitle, isTotal, type Row } from '@/lib/xlsx';
import { amount } from './shared';

/** Unduh laporan sebagai Excel, atau cetak / simpan PDF lewat dialog cetak browser. `name` tanpa ekstensi. */
export function ExportButtons({ name, title, subtitle, head, rows }: { name: string; title: string; subtitle: string; head: string[]; rows?: Row[] }) {
  const { user } = useAuth();
  const { print, portal, printing } = usePrint();
  const company = user?.company?.name ?? '';
  const numeric = (i: number) => !!rows?.some((row) => row.length > 1 && typeof row[i] === 'number');
  const document = () => <article className="doc report">
    <header className="head"><div><h2>{company}</h2><p><b>{title}</b></p><p className="muted">{subtitle}</p></div></header>
    <table>
      <thead><tr>{head.map((label, i) => <th key={i} className={numeric(i) ? 'num' : ''}>{label}</th>)}</tr></thead>
      <tbody>{rows!.map((row, y) => isTitle(row) ? <tr key={y}><td colSpan={head.length}><b>{row[0]}</b></td></tr>
        : <tr key={y}>{head.map((_, x) => { const value = row[x]; const text = typeof value === 'number' ? amount(value) : value; return <td key={x} className={numeric(x) ? 'num' : 'pre'}>{isTotal(row) ? <b>{text}</b> : text}</td>; })}</tr>)}</tbody>
    </table>
    <p className="foot">Dicetak {new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · Angka dalam rupiah; dalam kurung berarti negatif · Dibuat dengan MKASIR Living</p>
  </article>;
  return <>
    <button className="btn s" disabled={!rows} onClick={() => downloadXlsx(`${name}.xlsx`, [company, title, subtitle].filter(Boolean), head, rows!)}>Unduh Excel</button>
    <button className="btn s" disabled={!rows || printing} onClick={() => print(document(), head.length > 5 ? 'A4_WIDE' : 'A4', name)}>Cetak / PDF</button>
    {portal}
  </>;
}
