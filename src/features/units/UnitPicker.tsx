'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Building2, ChevronDown, Search, X } from 'lucide-react';
import { Chip } from '@/components/ui';
import { UNIT_STATUS } from '@/lib/format';
import type { UnitRow } from './types';

/** Teks yang dicari untuk satu unit: nomor, tower, lantai, tipe, dan statusnya. */
const haystack = (unit: UnitRow) =>
  `${unit.number} ${unit.block ?? ''} ${unit.tower.code} ${unit.tower.name} lantai ${unit.floor} lt ${unit.floor} ${unit.unitType.name} ${UNIT_STATUS[unit.status]?.label ?? ''}`.toLowerCase();
const place = (unit: UnitRow) => `${unit.tower.name} · Lantai ${unit.floor}`;

/**
 * Pilih unit dengan mengetik: cari nomor, tower, lantai ("lantai 3"), tipe, atau status.
 * Daftar dikelompokkan per tower dan lantai; nilai terpilih dikirim lewat input tersembunyi `name`.
 */
export function UnitPicker({ units, value, onChange, name = 'unitId', label = 'Unit', required = true }: {
  units: UnitRow[]; value: string; onChange: (id: string) => void; name?: string; label?: string; required?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const selected = units.find((unit) => unit.id === value);

  const shown = useMemo(() => {
    // "lantai 3" / "lt3" dan "tower b" dicocokkan persis; kata lain dicari di nomor, tipe, dan status.
    let rest = query.toLowerCase();
    const floor = /\b(?:lantai|lt)\.?\s*(\d+)\b/.exec(rest)?.[1];
    const tower = /\btower\s+(\S+)/.exec(rest)?.[1];
    rest = rest.replace(/\b(?:lantai|lt)\.?\s*\d+\b/, ' ').replace(/\btower\s+\S+/, ' ');
    const words = rest.split(/\s+/).filter(Boolean);
    return units.filter((unit) => {
      if (floor && unit.floor !== Number(floor)) return false;
      if (tower && unit.tower.code.toLowerCase() !== tower && unit.tower.name.toLowerCase() !== `tower ${tower}`) return false;
      const text = haystack(unit);
      return words.every((word) => text.includes(word));
    });
  }, [units, query]);
  const groups = useMemo(() => {
    const map = new Map<string, UnitRow[]>();
    for (const unit of shown) map.set(place(unit), [...(map.get(place(unit)) ?? []), unit]);
    return [...map];
  }, [shown]);

  // Wajib pilih dari daftar, bukan sekadar mengetik.
  useEffect(() => { input.current?.setCustomValidity(required && !value ? 'Pilih unit dari daftar' : ''); }, [required, value]);
  useEffect(() => { list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active, open]);

  function pick(unit: UnitRow) {
    onChange(unit.id);
    setQuery(''); setOpen(false);
  }
  function key(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      setActive((index) => Math.max(0, Math.min(shown.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (shown[active]) pick(shown[active]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation();
      setOpen(false); setQuery('');
    }
  }

  let index = -1;
  return <div className="unit-picker">
    <label htmlFor={id}>{label}</label>
    <div className="up-field">
      <Search size={16} aria-hidden className="up-icon" />
      <input ref={input} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={open && shown[active] ? `${id}-${shown[active].id}` : undefined} autoComplete="off"
        placeholder={selected ? '' : 'Ketik nomor unit, tower, atau lantai'}
        value={open ? query : selected ? `${selected.number} · ${place(selected)} · ${selected.unitType.name}` : ''}
        onFocus={() => { setOpen(true); setActive(Math.max(0, shown.findIndex((unit) => unit.id === value))); }}
        onBlur={() => { setOpen(false); setQuery(''); }}
        onClick={() => setOpen(true)}
        onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }} onKeyDown={key} />
      {selected && !open
        ? <button type="button" className="up-clear" aria-label="Kosongkan unit" onClick={() => { onChange(''); input.current?.focus(); }}><X size={16} /></button>
        : <ChevronDown size={16} aria-hidden className="up-caret" />}
      <input type="hidden" name={name} value={value} />
      {open && <div ref={list} id={`${id}-list`} role="listbox" className="up-list" onMouseDown={(event) => event.preventDefault()}>
        <p className="up-count">{shown.length ? `${shown.length} unit` : 'Tidak ada unit yang cocok'}{query && ` untuk "${query}"`}</p>
        {groups.map(([group, rows]) => <div key={group} role="group" aria-label={group}>
          <p className="up-group"><Building2 size={14} aria-hidden />{group}</p>
          {rows.map((unit) => {
            const at = ++index;
            const status = UNIT_STATUS[unit.status];
            return <div key={unit.id} id={`${id}-${unit.id}`} role="option" aria-selected={unit.id === value} data-index={at}
              className={`up-option${at === active ? ' on' : ''}`} onMouseEnter={() => setActive(at)} onClick={() => pick(unit)}>
              <b>{unit.number}</b>
              <span className="up-meta">{unit.unitType.name}{unit.areaM2 ? ` · ${unit.areaM2} m²` : ''}{unit.unitType.bedrooms ? ` · ${unit.unitType.bedrooms} KT` : ''}</span>
              {status && <Chip color={status.color}>{status.label}</Chip>}
            </div>;
          })}
        </div>)}
      </div>}
    </div>
  </div>;
}
