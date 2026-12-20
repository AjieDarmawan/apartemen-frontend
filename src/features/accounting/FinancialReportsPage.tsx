'use client';

import { useState, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, PageHeader } from '@/components/ui';
import { QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import type { Row } from '@/lib/xlsx';
import { ExportButtons } from './ExportButtons';
import { BudgetReport, TaxReport } from './ControlReports';
import { fd } from '@/lib/format';
import { amount, bookLabel, SOURCE_TYPES, NotActive, useBook, useProfile, type Profile } from './shared';

type TreeRow = { id: string; code: string; name: string; depth: number; header: boolean; amount: number };
type Section = { rows: TreeRow[]; total: number };
type ProfitLoss = {
  revenue: Section; cogs: Section; grossProfit: number; expense: Section; operatingProfit: number; otherIncome: Section; otherExpense: Section;
  profitBeforeTax: number; tax: number; netProfit: number;
};
type PLResponse = ProfitLoss & { from: string; to: string; compare: (ProfitLoss & { from: string; to: string }) | null };
type BalanceSheet = {
  asOf: string; assets: Section; liabilities: Section; equity: Section; priorYearsEarnings: number; currentYearEarnings: number;
  totalEquity: number; totalLiabilitiesEquity: number; balanced: boolean; difference: number;
};
type TrialBalance = {
  rows: { id: string; code: string; name: string; openingDebit: number; openingCredit: number; debit: number; credit: number; closingDebit: number; closingCredit: number }[];
  totals: { openingDebit: number; openingCredit: number; debit: number; credit: number; closingDebit: number; closingCredit: number }; balanced: boolean;
};
type CashSection = { rows: { id: string; code: string; name: string; amount: number }[]; total: number };
type CashFlow = { from: string; to: string; opening: number; operating: CashSection; investing: CashSection; financing: CashSection; netChange: number; closing: number; balanced: boolean };
type Csv = Row[];

const TABS = [['', 'Laba rugi'], ['neraca', 'Neraca'], ['arus-kas', 'Arus kas'], ['neraca-saldo', 'Neraca saldo'], ['per-unit', 'Laba rugi per unit'], ['dana-cadangan', 'Dana cadangan'], ['anggaran', 'Realisasi anggaran'], ['pajak', 'Rekap pajak']] as const;

/** Laporan keuangan dari jurnal: laba rugi, neraca, dan neraca saldo, per buku dan per properti. */
export function FinancialReportsPage() {
  const router = useRouter();
  const requested = useSearchParams().get('tab') ?? '';
  const tab = TABS.some(([value]) => value === requested) ? requested : '';
  const { can } = useAuth();
  const profile = useProfile();
  const p = profile.data;
  return <>
    <PageHeader title="Laporan keuangan" subtitle="Disusun dari jurnal akuntansi. Angka dalam rupiah; angka dalam kurung berarti negatif." />
    <div className="tabs mb-4" role="tablist" aria-label="Jenis laporan keuangan">
      {TABS.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''}
        onClick={() => router.replace(value ? `/laporan-keuangan?tab=${value}` : '/laporan-keuangan', { scroll: false })}>{label}</button>)}
    </div>
    <QueryState pending={profile.isPending} error={profile.error}>{p && (!p.active ? <NotActive canSetup={can('accounting.settings')} />
      : <Report key={tab} tab={tab} profile={p} />)}</QueryState>
  </>;
}

const span = (params: URLSearchParams) => `${fd(params.get('from')!, true)} s.d. ${fd(params.get('to')!, true)}`;

function Report({ tab, profile }: { tab: string; profile: Profile }) {
  const { can } = useAuth();
  const { book, select } = useBook(profile, true);
  const properties = useResource<{ id: string; name: string }[]>('/properties', can('unit.view'));
  const [propertyId, setPropertyId] = useState('');
  const [from, setFrom] = useState(`${profile.today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(profile.today);
  const [compare, setCompare] = useState('');
  const scope = { book, ...(propertyId ? { propertyId } : {}) };
  const filters = <div className="list-filters">
    {tab === 'anggaran' ? <label>Tahun<select value={from.slice(0, 4)} onChange={(event) => setFrom(`${event.target.value}-01-01`)}>{Array.from({ length: 6 }, (_, i) => Number(profile.today.slice(0, 4)) + 1 - i).map((year) => <option key={year}>{year}</option>)}</select></label>
      : tab === 'neraca' ? <label>Per tanggal<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label> : <>
      <label>Dari<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>Sampai<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
    </>}
    {tab === '' && <label>Bandingkan<select value={compare} onChange={(event) => setCompare(event.target.value)}>
      <option value="">Tanpa pembanding</option><option value="previous">Periode sebelumnya</option><option value="last-year">Periode sama tahun lalu</option>
    </select></label>}
    {tab !== 'dana-cadangan' && select}
    {!['arus-kas', 'dana-cadangan'].includes(tab) && properties.data && properties.data.length > 1 && <label>Properti<select value={propertyId} onChange={(event) => setPropertyId(event.target.value)}>
      <option value="">Semua properti</option>{properties.data.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>}
  </div>;
  const invalid = !['neraca', 'anggaran'].includes(tab) && from > to;
  const label = [bookLabel(book, profile), properties.data?.find((row) => row.id === propertyId)?.name].filter(Boolean).join(' · ');
  return <>
    {invalid && <p className="text-sm" style={{ color: 'var(--red)' }} role="alert">Tanggal mulai tidak boleh setelah tanggal selesai.</p>}
    {tab === 'neraca' ? <BalanceSheetView filters={filters} params={new URLSearchParams({ ...scope, asOf: to })} label={label} />
      : tab === 'arus-kas' ? <CashFlowView filters={filters} params={new URLSearchParams({ book, from, to })} enabled={!invalid} label={bookLabel(book, profile)} />
      : tab === 'per-unit' ? <UnitProfitView filters={filters} params={new URLSearchParams({ ...scope, from, to })} enabled={!invalid} label={label} />
      : tab === 'dana-cadangan' ? <SinkingFundView filters={filters} params={new URLSearchParams({ from, to })} enabled={!invalid} />
      : tab === 'anggaran' ? <BudgetReport filters={filters} params={new URLSearchParams({ ...scope, year: from.slice(0, 4) })} label={label} today={profile.today} />
      : tab === 'pajak' ? <TaxReport filters={filters} params={new URLSearchParams({ ...scope, from, to })} enabled={!invalid} label={label} />
      : tab === 'neraca-saldo' ? <TrialBalanceView filters={filters} params={new URLSearchParams({ ...scope, from, to })} enabled={!invalid} label={label} />
        : <ProfitLossView filters={filters} params={new URLSearchParams({ ...scope, from, to, ...(compare ? { compare } : {}) })} enabled={!invalid} label={label} />}
  </>;
}

/** Baris pohon akun + baris subtotal; `compare` menambah kolom pembanding yang dicocokkan per akun. */
function SectionRows({ title, section, compare, total }: { title: string; section: Section; compare?: Section; total: string }) {
  const prior = new Map(compare?.rows.map((row) => [row.id, row.amount]));
  return <>
    <tr><th scope="rowgroup" colSpan={compare ? 3 : 2} className="pt-4">{title}</th></tr>
    {section.rows.map((row) => <tr key={row.id}>
      <td style={{ paddingLeft: `${0.75 + row.depth * 1.1}rem` }}>{row.header ? <b>{row.name}</b> : `${row.code} · ${row.name}`}</td>
      <td className="text-right tabular-nums">{row.header ? <b>{amount(row.amount)}</b> : amount(row.amount)}</td>
      {compare && <td className="text-right tabular-nums text-muted">{amount(prior.get(row.id))}</td>}
    </tr>)}
    {!section.rows.length && <tr><td className="text-sm text-muted">Tidak ada saldo</td><td />{compare && <td />}</tr>}
    <Total label={total} value={section.total} prior={compare?.total} />
  </>;
}

function Total({ label, value, prior, strong }: { label: string; value: number; prior?: number; strong?: boolean }) {
  const cell = (n: number) => strong ? <b>{amount(n)}</b> : amount(n);
  return <tr className={strong ? 'bg-[var(--soft)]' : ''}><th scope="row">{label}</th><td className="text-right tabular-nums"><b>{cell(value)}</b></td>
    {prior !== undefined && <td className="text-right tabular-nums text-muted">{cell(prior)}</td>}</tr>;
}

function sectionCsv(title: string, section: Section, compare?: Section): Csv {
  const prior = new Map(compare?.rows.map((row) => [row.id, row.amount]));
  return [[title], ...section.rows.map((row) => [row.code, `${'  '.repeat(row.depth)}${row.name}`, row.amount, ...(compare ? [prior.get(row.id) ?? 0] : [])]),
    ['', `Total ${title.toLowerCase()}`, section.total, ...(compare ? [compare.total] : [])]];
}

function ProfitLossView({ filters, params, enabled, label }: { filters: ReactNode; params: URLSearchParams; enabled: boolean; label: string }) {
  const report = useResource<PLResponse>(`/accounting/reports/profit-loss?${params}`, enabled);
  const d = report.data;
  const c = d?.compare ?? undefined;
  const csv: Csv | undefined = d && [
    ...sectionCsv('Pendapatan', d.revenue, c?.revenue), ...sectionCsv('Beban pokok pendapatan', d.cogs, c?.cogs),
    ['', 'Laba kotor', d.grossProfit, ...(c ? [c.grossProfit] : [])],
    ...sectionCsv('Beban operasional', d.expense, c?.expense), ['', 'Laba usaha', d.operatingProfit, ...(c ? [c.operatingProfit] : [])],
    ...sectionCsv('Pendapatan lain-lain', d.otherIncome, c?.otherIncome), ...sectionCsv('Beban lain-lain', d.otherExpense, c?.otherExpense),
    ['', 'Laba sebelum pajak', d.profitBeforeTax, ...(c ? [c.profitBeforeTax] : [])], ['', 'Pajak penghasilan', d.tax, ...(c ? [c.tax] : [])],
    ['', 'Laba bersih', d.netProfit, ...(c ? [c.netProfit] : [])],
  ];
  return <Card title="Laba rugi" subtitle={d ? `${label} · ${fd(d.from, true)} s.d. ${fd(d.to, true)}` : label}
    actions={<ExportButtons name={`laba-rugi-${params.get('from')}-${params.get('to')}`} title="Laba rugi" subtitle={`${label} · ${span(params)}`} head={['Kode', 'Akun', 'Jumlah', ...(c ? [`${fd(c.from, true)} – ${fd(c.to, true)}`] : [])]} rows={csv} />}>
    {filters}
    <QueryState pending={enabled && report.isPending} error={report.error}>{d && <div className="overflow-x-auto"><table className="w-full text-left">
      <thead><tr><th scope="col">Akun</th><th scope="col" className="text-right">{fd(d.from, true)} – {fd(d.to, true)}</th>
        {c && <th scope="col" className="text-right">{fd(c.from, true)} – {fd(c.to, true)}</th>}</tr></thead>
      <tbody>
        <SectionRows title="Pendapatan" section={d.revenue} compare={c?.revenue} total="Total pendapatan" />
        <SectionRows title="Beban pokok pendapatan" section={d.cogs} compare={c?.cogs} total="Total beban pokok" />
        <Total label="Laba kotor" value={d.grossProfit} prior={c?.grossProfit} strong />
        <SectionRows title="Beban operasional" section={d.expense} compare={c?.expense} total="Total beban operasional" />
        <Total label="Laba usaha" value={d.operatingProfit} prior={c?.operatingProfit} strong />
        <SectionRows title="Pendapatan lain-lain" section={d.otherIncome} compare={c?.otherIncome} total="Total pendapatan lain-lain" />
        <SectionRows title="Beban lain-lain" section={d.otherExpense} compare={c?.otherExpense} total="Total beban lain-lain" />
        <Total label="Laba sebelum pajak" value={d.profitBeforeTax} prior={c?.profitBeforeTax} />
        <Total label="Pajak penghasilan" value={d.tax} prior={c?.tax} />
        <Total label="Laba bersih" value={d.netProfit} prior={c?.netProfit} strong />
      </tbody>
    </table></div>}</QueryState>
  </Card>;
}

function BalanceSheetView({ filters, params, label }: { filters: ReactNode; params: URLSearchParams; label: string }) {
  const report = useResource<BalanceSheet>(`/accounting/reports/balance-sheet?${params}`);
  const d = report.data;
  const csv: Csv | undefined = d && [
    ...sectionCsv('Aset', d.assets), ...sectionCsv('Kewajiban', d.liabilities), ...sectionCsv('Ekuitas', d.equity),
    ['', 'Laba tahun lalu (belum ditutup)', d.priorYearsEarnings], ['', 'Laba tahun berjalan', d.currentYearEarnings],
    ['', 'Total ekuitas', d.totalEquity], ['', 'Total kewajiban dan ekuitas', d.totalLiabilitiesEquity],
  ];
  return <Card title="Neraca" subtitle={d ? `${label} · per ${fd(d.asOf, true)}` : label}
    actions={<>{d && <Chip color={d.balanced ? '--grn' : '--red'}>{d.balanced ? 'Seimbang' : `Selisih ${amount(d.difference)}`}</Chip>}
      <ExportButtons name={`neraca-${params.get('asOf')}`} title="Neraca" subtitle={`${label} · per ${fd(params.get('asOf')!, true)}`} head={['Kode', 'Akun', 'Jumlah']} rows={csv} /></>}>
    {filters}
    <QueryState pending={report.isPending} error={report.error}>{d && <div className="grid items-start gap-6 lg:grid-cols-2">
      <table className="w-full text-left"><tbody>
        <SectionRows title="Aset" section={d.assets} total="Total aset" />
      </tbody></table>
      <table className="w-full text-left"><tbody>
        <SectionRows title="Kewajiban" section={d.liabilities} total="Total kewajiban" />
        <SectionRows title="Ekuitas" section={d.equity} total="Modal & ekuitas tercatat" />
        <Total label="Laba tahun lalu (belum ditutup)" value={d.priorYearsEarnings} />
        <Total label="Laba tahun berjalan" value={d.currentYearEarnings} />
        <Total label="Total ekuitas" value={d.totalEquity} />
        <Total label="Total kewajiban & ekuitas" value={d.totalLiabilitiesEquity} strong />
      </tbody></table>
    </div>}</QueryState>
  </Card>;
}

function TrialBalanceView({ filters, params, enabled, label }: { filters: ReactNode; params: URLSearchParams; enabled: boolean; label: string }) {
  const report = useResource<TrialBalance>(`/accounting/reports/trial-balance?${params}`, enabled);
  const d = report.data;
  const cols = ['openingDebit', 'openingCredit', 'debit', 'credit', 'closingDebit', 'closingCredit'] as const;
  const csv: Csv | undefined = d && [
    ...d.rows.map((row) => [row.code, row.name, ...cols.map((key) => row[key])]), ['', 'Total', ...cols.map((key) => d.totals[key])],
  ];
  return <Card title="Neraca saldo" subtitle={`${label} · ${fd(params.get('from')!, true)} s.d. ${fd(params.get('to')!, true)}`}
    actions={<>{d && <Chip color={d.balanced ? '--grn' : '--red'}>{d.balanced ? 'Seimbang' : 'Tidak seimbang'}</Chip>}
      <ExportButtons name={`neraca-saldo-${params.get('from')}-${params.get('to')}`} title="Neraca saldo" subtitle={`${label} · ${span(params)}`}
        head={['Kode', 'Akun', 'Saldo awal debit', 'Saldo awal kredit', 'Mutasi debit', 'Mutasi kredit', 'Saldo akhir debit', 'Saldo akhir kredit']} rows={csv} /></>}>
    {filters}
    <QueryState pending={enabled && report.isPending} error={report.error}>{d && <div className="overflow-x-auto"><table className="w-full text-left">
      <thead>
        <tr><th scope="col" rowSpan={2}>Akun</th><th scope="colgroup" colSpan={2} className="text-center">Saldo awal</th>
          <th scope="colgroup" colSpan={2} className="text-center">Mutasi</th><th scope="colgroup" colSpan={2} className="text-center">Saldo akhir</th></tr>
        <tr>{cols.map((key) => <th key={key} scope="col" className="text-right">{key.toLowerCase().includes('debit') ? 'Debit' : 'Kredit'}</th>)}</tr>
      </thead>
      <tbody>{d.rows.map((row) => <tr key={row.id}><td>{row.code} · {row.name}</td>{cols.map((key) => <td key={key} className="text-right tabular-nums">{amount(row[key])}</td>)}</tr>)}
        {!d.rows.length && <tr><td colSpan={7} className="text-sm text-muted">Tidak ada saldo atau mutasi</td></tr>}</tbody>
      <tfoot><tr><th scope="row">Total</th>{cols.map((key) => <td key={key} className="text-right tabular-nums"><b>{amount(d.totals[key])}</b></td>)}</tr></tfoot>
    </table></div>}</QueryState>
  </Card>;
}

type UnitMoney = { revenue: number; cogs: number; expense: number; other: number; grossProfit: number; netProfit: number };
type UnitProfit = { rows: (UnitMoney & { unitId: string | null; unitNumber: string | null; unitType: string | null; propertyName: string | null })[]; totals: UnitMoney };

function UnitProfitView({ filters, params, enabled, label }: { filters: ReactNode; params: URLSearchParams; enabled: boolean; label: string }) {
  const report = useResource<UnitProfit>(`/accounting/reports/unit-profit?${params}`, enabled);
  const d = report.data;
  const cols: [keyof UnitMoney, string][] = [['revenue', 'Pendapatan'], ['cogs', 'Beban pokok'], ['grossProfit', 'Laba kotor'], ['expense', 'Beban operasional'], ['other', 'Lain-lain'], ['netProfit', 'Laba bersih']];
  const name = (row: UnitProfit['rows'][number]) => row.unitNumber ?? 'Tanpa unit (area bersama)';
  const csv: Csv | undefined = d && [...d.rows.map((row) => [name(row), row.unitType, row.propertyName, ...cols.map(([key]) => row[key])]), ['Total', '', '', ...cols.map(([key]) => d.totals[key])]];
  return <Card title="Laba rugi per unit" subtitle={`${label} · ${fd(params.get('from')!, true)} s.d. ${fd(params.get('to')!, true)}`} 
    actions={<ExportButtons name={`laba-rugi-per-unit-${params.get('from')}-${params.get('to')}`} title="Laba rugi per unit" subtitle={`${label} · ${span(params)}`} head={['Unit', 'Tipe', 'Properti', ...cols.map(([, title]) => title)]} rows={csv} />}>
    {filters}
    <QueryState pending={enabled && report.isPending} error={report.error}>{d && <><div className="overflow-x-auto"><table className="w-full text-left">
      <thead><tr><th scope="col">Unit</th>{cols.map(([key, title]) => <th key={key} scope="col" className="text-right">{title}</th>)}</tr></thead>
      <tbody>{d.rows.map((row) => <tr key={`${row.unitId}-${row.propertyName}`}><td><b>{name(row)}</b><p className="text-xs text-muted">{[row.unitType, row.propertyName].filter(Boolean).join(' · ')}</p></td>{cols.map(([key]) => <td key={key} className="text-right tabular-nums">{amount(row[key])}</td>)}</tr>)}
        {!d.rows.length && <tr><td colSpan={7} className="text-sm text-muted">Belum ada pendapatan atau beban pada periode ini</td></tr>}</tbody>
      <tfoot><tr><th scope="row">Total</th>{cols.map(([key]) => <td key={key} className="text-right tabular-nums"><b>{amount(d.totals[key])}</b></td>)}</tr></tfoot>
    </table></div>
    {d.rows.some((row) => !row.unitId) && <p className="mt-3 text-sm text-muted">Biaya bersama masih di baris Tanpa unit sampai dibagi lewat Akuntansi › Alokasi biaya.</p>}</>}</QueryState>
  </Card>;
}

type SinkingFund = { from: string; to: string; opening: number; billed: number; used: number; closing: number; received: number; now: number; uncollected: number; reserve: number; transfer: number; usage: { entryId: string; number: string; date: string; memo: string; sourceType: string; amount: number }[] };

function SinkingFundView({ filters, params, enabled }: { filters: ReactNode; params: URLSearchParams; enabled: boolean }) {
  const report = useResource<SinkingFund>(`/accounting/reports/sinking-fund?${params}`, enabled);
  const d = report.data;
  const main: [string, number][] = d ? [['Saldo awal', d.opening], ['Ditagihkan ke pemilik', d.billed], ['Dipakai', -d.used], ['Saldo akhir', d.closing]] : [];
  const cash: [string, number][] = d ? [['Uang diterima pada periode ini', d.received], ['Belum dibayar pemilik (sekarang)', d.uncollected], ['Ada di rekening dana cadangan (sekarang)', d.reserve], ['Perlu dipindahkan ke rekening dana cadangan', d.transfer]] : [];
  const csv: Csv | undefined = d && [...[...main, ...cash].map(([title, value]) => ['', '', title, value]), ['Pemakaian'], ...d.usage.map((row) => [row.date, row.number, row.memo, row.amount])];
  return <Card title="Dana cadangan (sinking fund)" subtitle="Uang titipan pemilik unit untuk perbaikan besar. Dicatat sebagai kewajiban, bukan pendapatan." 
    actions={<ExportButtons name={`dana-cadangan-${params.get('from')}-${params.get('to')}`} title="Dana cadangan (sinking fund)" subtitle={span(params)} head={['Tanggal', 'Jurnal', 'Keterangan', 'Jumlah']} rows={csv} />}>
    {filters}
    <QueryState pending={enabled && report.isPending} error={report.error}>{d && <div className="space-y-5">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <table className="w-full text-left"><tbody>{main.map(([title, value], index) => <Total key={title} label={title} value={value} strong={index === 3} />)}</tbody></table>
        <table className="w-full text-left"><tbody>{cash.map(([title, value]) => <Total key={title} label={title} value={value} />)}</tbody></table>
      </div>
      <div className="overflow-x-auto"><h3 className="mb-2 font-bold">Pemakaian</h3><table className="w-full text-left">
        <thead><tr><th scope="col">Tanggal</th><th scope="col">Keterangan</th><th scope="col" className="text-right">Dipakai</th></tr></thead>
        <tbody>{d.usage.map((row) => <tr key={row.entryId}><td>{fd(row.date, true)}</td><td>{row.memo}<p className="text-xs text-muted">{[SOURCE_TYPES[row.sourceType], row.number].filter(Boolean).join(' · ')}</p></td><td className="text-right tabular-nums">{amount(row.amount)}</td></tr>)}
          {!d.usage.length && <tr><td colSpan={3} className="text-sm text-muted">Belum ada pemakaian pada periode ini</td></tr>}</tbody></table></div>
    </div>}</QueryState>
  </Card>;
}

function CashFlowView({ filters, params, enabled, label }: { filters: ReactNode; params: URLSearchParams; enabled: boolean; label: string }) {
  const report = useResource<CashFlow>(`/accounting/reports/cash-flow?${params}`, enabled);
  const d = report.data;
  const sections = d ? [['Arus kas dari aktivitas operasi', d.operating], ['Arus kas dari aktivitas investasi', d.investing], ['Arus kas dari aktivitas pendanaan', d.financing]] as const : [];
  const csv: Csv | undefined = d && [
    ['', 'Saldo kas awal', d.opening],
    ...sections.flatMap(([title, section]) => [[title] as Csv[number], ...section.rows.map((row) => [row.code, row.name, row.amount]), ['', `Total ${title.toLowerCase()}`, section.total]]),
    ['', 'Kenaikan (penurunan) kas', d.netChange], ['', 'Saldo kas akhir', d.closing],
  ];
  return <Card title="Arus kas" subtitle={d ? `${label} · ${fd(d.from, true)} s.d. ${fd(d.to, true)} · metode langsung` : label}
    actions={<>{d && !d.balanced && <Chip color="--red">Tidak cocok dengan mutasi kas</Chip>}
      <ExportButtons name={`arus-kas-${params.get('from')}-${params.get('to')}`} title="Arus kas (metode langsung)" subtitle={`${label} · ${span(params)}`} head={['Kode', 'Akun', 'Jumlah']} rows={csv} /></>}>
    {filters}
    <QueryState pending={enabled && report.isPending} error={report.error}>{d && <div className="overflow-x-auto"><table className="w-full text-left"><tbody>
      <Total label="Saldo kas & bank awal" value={d.opening} />
      {sections.map(([title, section]) => <SectionRows key={title} title={title} total={`Kas bersih ${title.replace("Arus kas dari ", "")}`} section={{ total: section.total, rows: section.rows.map((row) => ({ ...row, depth: 1, header: false })) }} />)}
      <Total label="Kenaikan (penurunan) kas" value={d.netChange} strong />
      <Total label="Saldo kas & bank akhir" value={d.closing} strong />
    </tbody></table></div>}</QueryState>
  </Card>;
}
