'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { Empty, ErrorState, Loading } from './ui';

type Column<T> = { label: string; render: (row: T) => ReactNode };

export function DataTable<T extends { id: string }>({ rows, columns, empty = 'Belum ada data' }: { rows: T[]; columns: Column<T>[]; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return <div className="overflow-x-auto"><table className="w-full text-left">
    <thead><tr>{columns.map((column) => <th key={column.label} scope="col">{column.label}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>{columns.map((column) => <td key={column.label}>{column.render(row)}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function useResource<T>(path: string, enabled = true) {
  return useQuery({ queryKey: ['resource', path], queryFn: async () => (await get<T>(path)).data, enabled });
}

export function useList<T>(path: string) {
  // Halaman terikat pada path: filter berubah = kembali ke halaman 1.
  const [position, setPosition] = useState({ path, page: 1 });
  const page = position.path === path ? position.page : 1;
  const setPage = (next: number) => setPosition({ path, page: next });
  const separator = path.includes('?') ? '&' : '?';
  const result = useQuery({
    queryKey: ['resource', path, page],
    queryFn: () => get<T[]>(`${path}${separator}page=${page}&pageSize=20`),
    placeholderData: keepPreviousData,
  });
  const total = Number(result.data?.meta?.total ?? result.data?.data.length ?? 0);
  return { result, pages: <Pagination page={page} total={total} onPage={setPage} /> };
}

function Pagination({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  if (total <= 20 && page === 1) return null;
  return <nav aria-label="Halaman data" className="mt-4 flex flex-wrap items-center justify-end gap-3">
    <button className="btn s" disabled={page === 1} onClick={() => onPage(page - 1)}>Sebelumnya</button>
    <span className="text-sm text-muted">Halaman {page} / {Math.max(1, Math.ceil(total / 20))}</span>
    <button className="btn s" disabled={total <= page * 20} onClick={() => onPage(page + 1)}>Berikutnya</button>
  </nav>;
}

export function QueryState({ pending, error, children }: { pending: boolean; error: unknown; children: ReactNode }) {
  if (pending) return <Loading />;
  if (error) return <ErrorState error={error} />;
  return children;
}

export function useWrite<T, V>(write: (value: V) => Promise<T>, onSuccess?: (value: T) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: async (value) => {
      onSuccess?.(value);
      await client.invalidateQueries();
    },
  });
}

export const Text = (data: FormData, field: string) => String(data.get(field) ?? '').trim();
export const NumberField = (data: FormData, field: string) => Number(Text(data, field));

export function Form({ onSubmit, error, pending, action, disabled = false, children }: { onSubmit: (data: FormData) => void; error: unknown; pending: boolean; action: string; disabled?: boolean; children: ReactNode }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }
  return <form onSubmit={submit} className="space-y-4">
    <fieldset disabled={pending} className="grid gap-4 md:grid-cols-2">{children}</fieldset>
    {Boolean(error) && <ErrorState error={error} />}
    <button className="btn p" aria-busy={pending} disabled={pending || disabled} type="submit">{pending ? 'Memproses…' : action}</button>
  </form>;
}
