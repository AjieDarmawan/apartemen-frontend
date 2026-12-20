'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { QueryState } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { AccountsTab } from './AccountsTab';
import { AllocationTab } from './AllocationTab';
import { CashTab } from './CashTab';
import { JournalsTab } from './JournalsTab';
import { LedgerTab } from './LedgerTab';
import { MappingTab } from './MappingTab';
import { PeriodsTab } from './PeriodsTab';
import { SetupTab } from './SetupTab';
import { NotActive, useBook, useProfile, type Book } from './shared';

const TABS = [
  ['', 'Jurnal', 'accounting.view'], ['kas', 'Kas & bank', 'accounting.view'], ['akun', 'Bagan akun', 'accounting.view'], ['buku-besar', 'Buku besar', 'accounting.view'],
  ['alokasi', 'Alokasi biaya', 'accounting.view'], ['periode', 'Periode', 'accounting.view'], ['pemetaan', 'Pemetaan akun', 'accounting.view'], ['pengaturan', 'Pengaturan & saldo awal', 'accounting.view'],
] as const;

/** Menu Akuntansi: jurnal, bagan akun, buku besar, tutup buku, dan aktivasi. Tab dipilih lewat ?tab=. */
export function AccountingPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const profile = useProfile();
  const p = profile.data;
  const tabs = TABS.filter(([, , permission]) => can(permission) || (requested === 'pengaturan' && can('accounting.settings')));
  // Belum aktif: langsung ke Pengaturan bagi yang bisa mengaktifkan.
  const tab = p && !p.active && can('accounting.settings') ? 'pengaturan' : tabs.some(([value]) => value === requested) ? requested : tabs[0]?.[0] ?? 'pengaturan';
  const ledgerish = tab === 'akun' || tab === 'buku-besar' || tab === 'alokasi' || tab === '';
  const { book, select } = useBook(p, ledgerish);
  return <>
    <PageHeader title="Akuntansi" subtitle="Jurnal, kas & bank, bagan akun, buku besar, dan tutup buku bulanan. Laba rugi dan neraca ada di menu Laporan keuangan." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan akuntansi">
      {(tabs.length ? tabs : TABS.filter(([value]) => value === 'pengaturan')).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/akuntansi?tab=${value}` : '/akuntansi', { scroll: false })}>{label}</button>)}
    </div>
    <QueryState pending={profile.isPending} error={profile.error}>{p && (
      tab === 'pengaturan' ? <SetupTab profile={p} book={book === 'ALL' ? 'OPERATOR' : book} bookSelect={select} />
        : !p.active ? <NotActive canSetup={can('accounting.settings')} />
          : tab === 'kas' ? <CashTab profile={p} />
          : tab === 'alokasi' ? <AllocationTab profile={p} book={book} bookSelect={select} />
          : tab === 'pemetaan' ? <MappingTab profile={p} />
          : tab === 'akun' ? <AccountsTab profile={p} book={book} bookSelect={select} />
            : tab === 'buku-besar' ? <LedgerTab profile={p} book={book} bookSelect={select} />
              : tab === 'periode' ? <PeriodsTab profile={p} book={(book === 'ALL' ? 'OPERATOR' : book) as Book} bookSelect={select} />
                : <JournalsTab profile={p} book={book} bookSelect={select} />
    )}</QueryState>
  </>;
}
