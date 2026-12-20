'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { AgreementsTab } from './AgreementsTab';
import { ChargesTab } from './ChargesTab';
import { PayoutsTab } from './PayoutsTab';
import { RecapTab, SettingsTab } from './RecapTab';
import { StatementsTab } from './StatementsTab';

const TABS = [['', 'Laporan bulanan'], ['perjanjian', 'Perjanjian'], ['tagihan', 'Tagihan ke pemilik'], ['pembayaran', 'Pembayaran'], ['rekap', 'Rekap tahunan'], ['pengaturan', 'Pengaturan']] as const;

/** Menu Bagi hasil: perjanjian dengan pemilik unit, laporan tiap bulan, dan pembayarannya. */
export function OwnerSharePage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([value]) => value !== 'pengaturan' || can('settings.manage'));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  return <>
    <PageHeader title="Bagi hasil pemilik" subtitle="Bagian pemilik dari unit yang Anda sewakan: perjanjian, laporan tiap bulan, dan pembayarannya." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan bagi hasil">{tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
      onClick={() => router.replace(value ? `/bagi-hasil?tab=${value}` : '/bagi-hasil', { scroll: false })}>{label}</button>)}</div>
    {tab === 'perjanjian' ? <AgreementsTab /> : tab === 'tagihan' ? <ChargesTab /> : tab === 'pembayaran' ? <PayoutsTab /> : tab === 'rekap' ? <RecapTab /> : tab === 'pengaturan' ? <SettingsTab /> : <StatementsTab />}
  </>;
}
