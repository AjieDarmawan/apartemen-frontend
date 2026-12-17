'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Ellipsis } from 'lucide-react';
import { Empty } from './ui';

type PagedColumn<T> = { label: string; render: (row: T) => ReactNode; /** Nilai untuk mengurutkan; tanpa ini kolomnya tidak bisa diurutkan. */ sort?: (row: T) => string | number; /** Judul hanya untuk pembaca layar. */ hideLabel?: boolean };
const SIZES = [10, 25, 50];

/** Tabel untuk data yang sudah dimuat semua: urut per kolom dan dibagi per halaman. `filterKey` berubah = kembali ke halaman 1. */
export function PagedTable<T extends { id: string }>({ rows, columns, empty, filterKey = '' }: { rows: T[]; columns: PagedColumn<T>[]; empty: string; filterKey?: string }) {
  const [sort, setSort] = useState({ index: 0, desc: false });
  const [size, setSize] = useState(SIZES[0]!);
  const [position, setPosition] = useState({ filterKey, page: 1 });
  if (!rows.length) return <Empty>{empty}</Empty>;

  const value = columns[sort.index]?.sort;
  const sorted = value ? [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id')) * (sort.desc ? -1 : 1);
  }) : rows;
  const pages = Math.ceil(rows.length / size);
  const page = Math.min(pages, position.filterKey === filterKey ? position.page : 1);
  const go = (next: number) => setPosition({ filterKey, page: next });
  const start = (page - 1) * size;
  const order = (index: number) => { setSort((now) => ({ index, desc: now.index === index && !now.desc })); go(1); };

  return <>
    <div className="scroll"><table className="paged">
      <thead><tr>{columns.map((column, index) => {
        const on = sort.index === index;
        const Arrow = !on ? ChevronsUpDown : sort.desc ? ArrowDown : ArrowUp;
        return <th key={column.label} scope="col" aria-sort={column.sort && on ? (sort.desc ? 'descending' : 'ascending') : undefined}>
          {column.sort ? <button type="button" className={on ? 'on' : undefined} onClick={() => order(index)}>{column.label}<Arrow size={13} aria-hidden /></button>
            : column.hideLabel ? <span className="sr-only">{column.label}</span> : column.label}
        </th>;
      })}</tr></thead>
      <tbody>{sorted.slice(start, start + size).map((row) => <tr key={row.id}>{columns.map((column) => <td key={column.label}>{column.render(row)}</td>)}</tr>)}</tbody>
    </table></div>
    <div className="pager">
      <label>Tampilkan<select value={size} onChange={(event) => { setSize(Number(event.target.value)); go(1); }}>{SIZES.map((option) => <option key={option} value={option}>{option}</option>)}</select>per halaman</label>
      <span role="status">{start + 1}–{Math.min(start + size, rows.length)} dari {rows.length}</span>
      <nav aria-label="Halaman data">
        <button type="button" className="ib" aria-label="Halaman sebelumnya" disabled={page === 1} onClick={() => go(page - 1)}><ChevronLeft size={18} aria-hidden /></button>
        <span>{page} / {pages}</span>
        <button type="button" className="ib" aria-label="Halaman berikutnya" disabled={page === pages} onClick={() => go(page + 1)}><ChevronRight size={18} aria-hidden /></button>
      </nav>
    </div>
  </>;
}

type Action = { label: string; onClick: () => void; danger?: boolean; disabled?: boolean };

/** Tombol titik tiga berisi aksi satu baris. Memakai popover supaya tidak terpotong tabel yang bisa digeser. */
export function RowMenu({ label, actions }: { label: string; actions: Action[] }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const place = () => {
    const box = button.current?.getBoundingClientRect();
    const style = menu.current?.style;
    if (!box || !style) return;
    const above = innerHeight - box.bottom < actions.length * 44 + 24;
    style.right = `${document.documentElement.clientWidth - box.right}px`;
    style.top = above ? 'auto' : `${box.bottom + 4}px`;
    style.bottom = above ? `${innerHeight - box.top + 4}px` : 'auto';
  };
  const hide = () => { if (menu.current?.matches(':popover-open')) menu.current.hidePopover(); };
  return <>
    <button ref={button} type="button" className="ib" aria-label={label} popoverTarget={id}><Ellipsis size={18} aria-hidden /></button>
    <div ref={menu} id={id} popover="auto" className="row-menu" onBeforeToggle={(event) => {
      if (event.newState === 'open') { place(); addEventListener('scroll', hide, { capture: true, once: true }); } else removeEventListener('scroll', hide, { capture: true });
    }}>
      {actions.map((action) => <button key={action.label} type="button" className={action.danger ? 'danger' : undefined} disabled={action.disabled} onClick={() => { hide(); action.onClick(); }}>{action.label}</button>)}
    </div>
  </>;
}
