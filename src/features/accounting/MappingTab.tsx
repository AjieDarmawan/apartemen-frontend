'use client';

import { useState } from 'react';
import { Card, Chip, ErrorState, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { ASSET_CATEGORIES } from '@/features/assets/labels';
import { EXPENSE_CATEGORIES } from '@/features/building/labels';
import { DEDUCTIBLES } from '@/features/ownershare/shared';
import { AccountOptions, bookLabel, useAccounts, type Account, type Profile } from './shared';

type Mapping = { key: string; accountId: string; defaultAccountId: string };
const BUILDING: Record<string, string> = {
  IPL: 'IPL', SERVICE_CHARGE: 'Service charge', SINKING_FUND: 'Sinking fund', ELECTRICITY: 'Listrik', WATER: 'Air', LATE_FEE: 'Denda keterlambatan', OTHER: 'Lain-lain',
};
const ISSUES: Record<string, string> = { UNIT: 'Dipakai di unit', AREA: 'Dipakai di area umum', HOUSEKEEPING: 'Amenities & housekeeping', OFFICE: 'Perlengkapan kantor' };

/** Akun yang dipakai jurnal otomatis. Perubahan hanya berlaku untuk transaksi berikutnya. */
export function MappingTab({ profile }: { profile: Profile }) {
  const { can } = useAuth();
  const toast = useToast();
  const mappings = useResource<Mapping[]>('/accounting/mappings');
  const accounts = useAccounts();
  const cash = useResource<{ accounts: { accountId: string }[] }>('/accounting/cash-accounts', can('accounting.view'));
  const [changes, setChanges] = useState<Record<string, string>>({});
  const editable = can('accounting.settings');
  const save = useWrite(() => api('/accounting/mappings', { method: 'PUT', body: JSON.stringify({ items: Object.entries(changes).map(([key, accountId]) => ({ key, accountId })) }) }),
    () => { toast('Pemetaan akun disimpan'); setChanges({}); });
  const all = accounts.data ?? [];
  const cashIds = new Set(cash.data?.accounts.map((row) => row.accountId));
  const groups: { title: string; note: string; prefix: string; labels: Record<string, string>; pick: (acc: Account) => boolean }[] = [
    { title: 'Uang masuk & keluar', note: 'Rekening yang dipakai untuk tiap cara bayar.', prefix: 'cash.', labels: PAYMENT_METHODS, pick: (acc) => cashIds.has(acc.id) },
    ...(profile.bookMode === 'SEPARATE' ? [{
      title: `Rekening khusus ${bookLabel('ESTATE', profile)}`, note: 'Untuk iuran dan biaya gedung. Bila sama dengan rekening Operator, sistem mencatat utang-piutang antar-buku.',
      prefix: 'cash.ESTATE.', labels: PAYMENT_METHODS, pick: (acc: Account) => cashIds.has(acc.id),
    }] : []),
    { title: 'Pengeluaran', note: 'Akun beban untuk tiap kategori pengeluaran.', prefix: 'expense.', labels: EXPENSE_CATEGORIES, pick: (acc) => ['EXPENSE', 'COGS', 'OTHER_EXPENSE'].includes(acc.type) },
    { title: 'Tagihan iuran', note: 'Akun untuk tiap baris tagihan. Sinking fund masuk kewajiban, bukan pendapatan.', prefix: 'building.', labels: BUILDING, pick: (acc) => ['REVENUE', 'OTHER_INCOME', 'LIABILITY'].includes(acc.type) },
    { title: 'Barang keluar gudang', note: 'Akun beban saat barang gudang dipakai.', prefix: 'issue.', labels: ISSUES, pick: (acc) => ['EXPENSE', 'COGS', 'OTHER_EXPENSE'].includes(acc.type) },
    { title: 'Biaya sebelum bagi hasil', note: 'Akun yang dihitung sebagai biaya unit bila jenis biayanya dipilih di perjanjian pemilik.', prefix: 'owner_deductible.', labels: DEDUCTIBLES, pick: (acc) => ['EXPENSE', 'COGS', 'OTHER_EXPENSE'].includes(acc.type) },
    { title: 'Penyusutan', note: 'Akun beban penyusutan. Aset di dalam unit masuk beban pokok, aset umum masuk beban operasional.', prefix: 'depr.', labels: { UNIT: 'Aset di dalam unit', COMMON: 'Aset umum & gedung' }, pick: (acc) => ['EXPENSE', 'COGS', 'OTHER_EXPENSE'].includes(acc.type) },
    { title: 'Pembelian aset', note: 'Akun aset untuk tiap kategori barang yang dibeli lewat PO atau kasbon.', prefix: 'asset.', labels: ASSET_CATEGORIES, pick: (acc) => acc.type === 'ASSET' },
  ];
  const dirty = Object.keys(changes).length;
  return <QueryState pending={mappings.isPending || accounts.isPending || (can('accounting.view') && cash.isPending)} error={mappings.error ?? accounts.error ?? cash.error}>
    <div className="space-y-4">
      {groups.map((group) => <Card key={group.prefix} title={group.title} subtitle={group.note}>
        <div className="grid gap-3 md:grid-cols-2">{Object.entries(group.labels).map(([name, label]) => {
          const row = mappings.data?.find((item) => item.key === group.prefix + name);
          if (!row) return null;
          const value = changes[row.key] ?? row.accountId;
          // Akun terpasang yang sudah tidak memenuhi syarat tetap ditampilkan supaya pilihannya tidak kosong.
          const options = all.filter((acc) => group.pick(acc) || acc.id === value);
          return <label key={row.key}><span className="flex items-center gap-2">{label}{value !== row.defaultAccountId && <Chip color="--blu">Diubah</Chip>}</span>
            <select value={value} disabled={!editable} onChange={(event) => setChanges((current) => {
              const { [row.key]: _old, ...rest } = current;
              return event.target.value === row.accountId ? rest : { ...rest, [row.key]: event.target.value };
            })}><AccountOptions accounts={options} /></select></label>;
        })}</div>
      </Card>)}
      {Boolean(save.error) && <ErrorState error={save.error} />}
      {editable && <div className="flex flex-wrap items-center gap-3">
        <button className="btn p" aria-busy={save.isPending} disabled={!dirty || save.isPending} onClick={() => save.mutate(undefined)}>Simpan pemetaan</button>
        {dirty > 0 && <button className="btn s" onClick={() => setChanges({})}>Batalkan {dirty} perubahan</button>}
        <p className="text-sm text-muted">Berlaku untuk transaksi berikutnya. Jurnal yang sudah ada tidak berubah.</p>
      </div>}
    </div>
  </QueryState>;
}
