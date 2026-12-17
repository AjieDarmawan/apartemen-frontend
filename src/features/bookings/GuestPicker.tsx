'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import type { Guest } from './types';

/**
 * Satu kolom untuk mencari dan memilih penyewa: ketik nama atau nomor HP, hasilnya langsung muncul di bawahnya.
 * Pencarian dikirim ke server lewat `onSearch`; `options` adalah hasilnya.
 */
export function GuestPicker({ options, value, onChange, onSearch, loading, onCreate }: {
  options: Guest[]; value: string; onChange: (guest: Guest | undefined) => void; onSearch: (text: string) => void; loading?: boolean; onCreate?: (name: string) => void;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<Guest>();
  const selected = options.find((guest) => guest.id === value) ?? (picked?.id === value ? picked : undefined);
  // Baris terakhir = tambah penyewa baru.
  const count = options.length + (onCreate ? 1 : 0);

  useEffect(() => { const timer = setTimeout(() => onSearch(query.trim()), 250); return () => clearTimeout(timer); }, [query, onSearch]);
  useEffect(() => { list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active, open]);

  function choose(index: number) {
    if (index === options.length) { setOpen(false); onCreate?.(query.trim()); return; }
    const guest = options[index];
    if (!guest) return;
    setPicked(guest); onChange(guest); setQuery(''); setOpen(false);
  }
  function key(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      setActive((index) => Math.max(0, Math.min(count - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter' && open) { event.preventDefault(); choose(active); }
    else if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(''); }
  }

  return <div className="unit-picker">
    <label htmlFor={id}>Penyewa</label>
    <div className="up-field">
      <Search size={16} aria-hidden className="up-icon" />
      <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off"
        aria-activedescendant={open ? `${id}-${active}` : undefined} placeholder={selected ? '' : 'Ketik nama atau nomor HP penyewa'}
        value={open ? query : selected ? `${selected.fullName} · ${selected.phone}` : ''}
        onFocus={() => { setOpen(true); setActive(0); }} onClick={() => setOpen(true)} onBlur={() => { setOpen(false); setQuery(''); }}
        onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }} onKeyDown={key} />
      {selected && !open && <button type="button" className="up-clear" aria-label="Kosongkan penyewa" onClick={() => onChange(undefined)}><X size={16} /></button>}
      {open && <div ref={list} id={`${id}-list`} role="listbox" className="up-list" onMouseDown={(event) => event.preventDefault()}>
        <p className="up-count">{loading ? 'Mencari…' : options.length ? `${options.length} penyewa${query ? ` cocok dengan "${query}"` : ' terbaru'}` : 'Tidak ada penyewa yang cocok'}</p>
        {options.map((guest, index) => <div key={guest.id} id={`${id}-${index}`} role="option" aria-selected={guest.id === value} data-index={index}
          className={`up-option${index === active ? ' on' : ''}`} onMouseEnter={() => setActive(index)} onClick={() => choose(index)}>
          <b>{guest.fullName}</b><span className="up-meta">{guest.phone}{guest.email ? ` · ${guest.email}` : ''}</span>
        </div>)}
        {onCreate && <div id={`${id}-${options.length}`} role="option" aria-selected={false} data-index={options.length}
          className={`up-option up-new${active === options.length ? ' on' : ''}`} onMouseEnter={() => setActive(options.length)} onClick={() => choose(options.length)}>
          <UserPlus size={16} aria-hidden /><b>{query.trim() ? `Tambah "${query.trim()}" sebagai penyewa baru` : 'Tambah penyewa baru'}</b>
        </div>}
      </div>}
    </div>
  </div>;
}
