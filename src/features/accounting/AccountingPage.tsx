'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { QueryState } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { AccountsTab } from './AccountsTab';
import { AllocationTab } from './AllocationTab';
import { BankTab } from './BankTab';
import { CashTab } from './CashTab';
import { JournalsTab } from './JournalsTab';
import { LedgerTab } from './LedgerTab';
import { MappingTab } from './MappingTab';
import { PeriodsTab } from './PeriodsTab';
import { PrepaidTab } from './PrepaidTab';
import { RecurringTab } from './RecurringTab';
import { SetupTab } from './SetupTab';
import { TaxTab } from './TaxTab';
import { NotActive, useBook, useProfile, type Book } from './shared';

const TABS = [
  ['', 'Jurnal', 'accounting.view'], ['kas', 'Kas & bank', 'accounting.view'], ['rekonsiliasi', 'Rekonsiliasi bank', 'accounting.view'], ['akun', 'Bagan akun', 'accounting.view'], ['buku-besar', 'Buku besar', 'accounting.view'],
  ['berulang', 'Jurnal berulang', 'accounting.view'], ['prabayar', 'Biaya dibayar di muka', 'accounting.view'], ['alokasi', 'Alokasi biaya', 'accounting.view'], ['periode', 'Tutup buku', 'accounting.view'], ['pajak', 'Pajak & cadangan', 'accounting.view'], ['pemetaan', 'Pemetaan akun', 'accounting.view'], ['pengaturan', 'Pengaturan & saldo awal', 'accounting.view'],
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
  const ledgerish = tab === 'akun' || tab === 'buku-besar' || tab === 'alokasi' || tab === 'berulang' || tab === 'prabayar' || tab === '';
  const { book, select } = useBook(p, ledgerish);
  return <>
    <PageHeader title="Akuntansi" subtitle="Jurnal, kas & bank, bagan akun, buku besar, dan tutup buku bulanan. Laba rugi dan neraca ada di menu Laporan keuangan." />
    <div className="tabs mb-4 flex-wrap" role="tablist" aria-label="Tampilan akuntansi">
      {(tabs.length ? tabs : TABS.filter(([value]) => value === 'pengaturan')).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/akuntansi?tab=${value}` : '/akuntansi', { scroll: false })}>{label}</button>)}
    </div>
    <QueryState pending={profile.isPending} error={profile.error}>{p && (
      tab === 'pengaturan' ? <SetupTab profile={p} book={book === 'ALL' ? 'OPERATOR' : book} bookSelect={select} />
        : !p.active ? <NotActive canSetup={can('accounting.settings')} />
          : tab === 'kas' ? <CashTab profile={p} />
          : tab === 'rekonsiliasi' ? <BankTab profile={p} />
          : tab === 'berulang' ? <RecurringTab profile={p} book={book} bookSelect={select} />
          : tab === 'prabayar' ? <PrepaidTab profile={p} book={book} bookSelect={select} />
          : tab === 'pajak' ? <TaxTab />
          : tab === 'alokasi' ? <AllocationTab profile={p} book={book} bookSelect={select} />
          : tab === 'pemetaan' ? <MappingTab profile={p} />
          : tab === 'akun' ? <AccountsTab profile={p} book={book} bookSelect={select} />
            : tab === 'buku-besar' ? <LedgerTab profile={p} book={book} bookSelect={select} />
              : tab === 'periode' ? <PeriodsTab profile={p} book={(book === 'ALL' ? 'OPERATOR' : book) as Book} bookSelect={select} />
                : <JournalsTab profile={p} book={book} bookSelect={select} />
    )}</QueryState>
  </>;
}
