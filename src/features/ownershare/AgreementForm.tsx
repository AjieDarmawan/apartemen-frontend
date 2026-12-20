'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/components/ui';
import { Form, QueryState, useResource, useWrite } from '@/components/Workspace';
import { amount, monthName } from '@/features/accounting/shared';
import { useTaxCodes } from '@/features/accounting/tax';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIn } from '@/lib/period';
import { DEDUCTIBLES, SCHEME_NOTES, SCHEMES, type Agreement, type Terms } from './shared';

export interface Draft { unitId?: string; ownerId?: string; unitNumber?: string; ownerName?: string; since?: string }
type Owned = { id: string; number: string; owner: { id: string; name: string; since: string; isCompany: boolean } | null };
type Month = { period: string; revenue: number; deductions: number; managementFee: number; nightsSold: number; nightsAvailable: number; owner: number };

const USUAL = ['UNIT_MAINTENANCE', 'AMENITIES', 'OTA_COMMISSION', 'UTILITIES'];
const bp = (value: string) => (value ? Math.round(Number(value) * 100) : null);
const num = (value: string) => (value ? Number(value) : null);

/** Perjanjian baru atau draf yang diubah, dengan simulasi dari tiga bulan terakhir. */
export function AgreementForm({ draft, agreement, onDone }: { draft: Draft; agreement?: Agreement; onDone: (id: string) => void }) {
  const { user, can } = useAuth();
  const toast = useToast();
  const today = todayIn(user?.company?.timezone);
  const fixed = !!draft.unitId;
  const properties = useResource<{ id: string; name: string }[]>('/properties', !fixed && can('unit.view'));
  const [propertyId, setPropertyId] = useState('');
  const property = propertyId || properties.data?.[0]?.id || '';
  const units = useResource<Owned[]>(`/unit-ownerships${property ? `?propertyId=${property}` : ''}`, !fixed);
  const owned = (units.data ?? []).filter((row) => row.owner && !row.owner.isCompany);
  const codes = useTaxCodes(can('owner.share.manage')).data?.codes.filter((row) => row.isActive && row.kind.startsWith('WHT')) ?? [];
  const from = agreement;
  const [f, setF] = useState({
    unitId: draft.unitId ?? '', scheme: from?.scheme ?? 'REVENUE_SHARE_NET', pct: from ? String((from.ownerPctBp ?? 0) / 100 || '') : '70', fee: from?.managementFeeBp != null ? String(from.managementFeeBp / 100) : '', fixed: String(from?.fixedMonthly ?? ''), floor: String(from?.minGuaranteeMonthly || ''),
    base: from?.revenueBase ?? 'RENT_ONLY', deductibles: from?.deductibles ?? USUAL, ipl: from?.iplPaidBy ?? 'OWNER', offset: from?.offsetBuildingBills ?? false, quota: from?.ownerUseNightsPerYear != null ? String(from.ownerUseNightsPerYear) : '',
    bank: from?.payoutBankName ?? '', account: from?.payoutAccount ?? '', holder: from?.payoutHolder ?? '', wht: from?.whtCodeId ?? '', start: from?.startDate ?? (draft.since && draft.since > `${today.slice(0, 7)}-01` ? draft.since : `${today.slice(0, 7)}-01`), end: from?.endDate ?? '', notes: from?.notes ?? '',
  });
  const set = (change: Partial<typeof f>) => setF({ ...f, ...change });
  const owner = fixed ? { id: draft.ownerId!, name: draft.ownerName! } : owned.find((row) => row.id === f.unitId)?.owner;
  const percent = f.scheme.startsWith('REVENUE_SHARE');
  const costs = ['REVENUE_SHARE_NET', 'MANAGEMENT_FEE'].includes(f.scheme);
  const terms: Terms = {
    unitId: f.unitId, ownerId: owner?.id ?? '', scheme: f.scheme, ownerPctBp: percent ? bp(f.pct) : null, managementFeeBp: f.scheme === 'MANAGEMENT_FEE' ? bp(f.fee) : null, fixedMonthly: f.scheme === 'FIXED_RENT' ? num(f.fixed) : null, minGuaranteeMonthly: f.scheme === 'FIXED_RENT' ? 0 : Number(f.floor || 0),
    revenueBase: f.base, deductibles: costs ? f.deductibles : [], iplPaidBy: f.ipl, offsetBuildingBills: f.ipl === 'OWNER' && f.offset, ownerUseNightsPerYear: num(f.quota), payoutBankName: f.bank.trim() || null, payoutAccount: f.account.trim() || null, payoutHolder: f.holder.trim() || null,
    whtCodeId: f.wht || null, startDate: f.start, endDate: f.end || null, notes: f.notes.trim() || null,
  };
  const ready = !!terms.unitId && !!terms.ownerId && !!(terms.ownerPctBp || terms.managementFeeBp !== null || terms.fixedMonthly);
  const save = useWrite(async () => (agreement ? await api<{ id: string; number: string }>(`/owner-agreements/${agreement.id}`, { method: 'PUT', body: JSON.stringify(terms) }) : await post<{ id: string; number: string }>('/owner-agreements', terms)).data,
    (data) => { toast(agreement ? 'Perubahan disimpan' : `${data.number} disimpan sebagai draf`); onDone(data.id); });

  return <QueryState pending={!fixed && (properties.isLoading || units.isLoading)} error={properties.error ?? units.error}><Form onSubmit={() => save.mutate(undefined)} pending={save.isPending} error={save.error} action={agreement ? 'Simpan perubahan' : 'Simpan draf'}>
    {fixed ? <p className="md:col-span-2">Unit <b>{draft.unitNumber}</b>, pemilik <b>{draft.ownerName}</b></p> : <>
      {(properties.data?.length ?? 0) > 1 && <label>Properti<select value={property} onChange={(event) => { setPropertyId(event.target.value); set({ unitId: '' }); }}>{properties.data!.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
      <label>Unit<select required value={f.unitId} onChange={(event) => set({ unitId: event.target.value })}><option value="" disabled>{owned.length ? 'Pilih unit' : 'Belum ada unit yang punya pemilik'}</option>{owned.map((row) => <option key={row.id} value={row.id}>{row.number} · {row.owner!.name}</option>)}</select></label>
      {!owned.length && <p className="text-sm text-muted md:col-span-2">Catat dulu pemilik unitnya di menu Pemilik unit.</p>}</>}
    <label className="md:col-span-2">Skema<select value={f.scheme} onChange={(event) => set({ scheme: event.target.value })}>{Object.entries(SCHEMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><span className="text-sm font-normal text-muted">{SCHEME_NOTES[f.scheme]}</span></label>
    {percent && <label>Bagian pemilik (%)<input type="number" required min={0.01} max={100} step={0.01} value={f.pct} onChange={(event) => set({ pct: event.target.value })} /></label>}
    {f.scheme === 'MANAGEMENT_FEE' && <label>Fee pengelolaan (% dari pendapatan)<input type="number" required min={0} max={100} step={0.01} value={f.fee} onChange={(event) => set({ fee: event.target.value })} /></label>}
    {f.scheme === 'FIXED_RENT' ? <label>Sewa tetap per bulan (Rp)<input type="number" required min={1} value={f.fixed} onChange={(event) => set({ fixed: event.target.value })} /></label> : <>
      <label>Jaminan minimum per bulan (Rp)<input type="number" min={0} placeholder="Kosongkan bila tidak ada" value={f.floor} onChange={(event) => set({ floor: event.target.value })} /></label>
      <label>Dihitung dari<select value={f.base} onChange={(event) => set({ base: event.target.value })}><option value="RENT_ONLY">Uang sewa saja</option><option value="RENT_AND_FEES">Uang sewa dan biaya tambahan</option></select></label></>}
    {costs && <fieldset className="md:col-span-2"><legend className="mb-2 font-bold">Biaya yang dipotong sebelum dibagi</legend><div className="grid gap-2 md:grid-cols-2">{Object.entries(DEDUCTIBLES).map(([key, label]) => <label key={key} className="flex items-center">
      <input type="checkbox" checked={f.deductibles.includes(key)} onChange={(event) => set({ deductibles: event.target.checked ? [...f.deductibles, key] : f.deductibles.filter((item) => item !== key) })} />{label}</label>)}</div></fieldset>}
    <Simulation terms={terms} ready={ready} />
    <label>Mulai berlaku<input type="date" required value={f.start} onChange={(event) => set({ start: event.target.value })} /></label>
    <label>Berakhir (boleh kosong)<input type="date" min={f.start} value={f.end} onChange={(event) => set({ end: event.target.value })} /></label>
    <label>Iuran gedung dibayar oleh<select value={f.ipl} onChange={(event) => set({ ipl: event.target.value })}><option value="OWNER">Pemilik</option><option value="OPERATOR">Operator</option></select></label>
    <label>Pemilik memakai unitnya sendiri (malam / tahun)<input type="number" min={0} max={366} placeholder="Kosongkan bila tidak dibatasi" value={f.quota} onChange={(event) => set({ quota: event.target.value })} /></label>
    {f.ipl === 'OWNER' && <label className="flex items-center md:col-span-2"><input type="checkbox" checked={f.offset} onChange={(event) => set({ offset: event.target.checked })} />Potong tagihan iuran yang belum dibayar dari bagi hasil</label>}
    <label>Bank<input maxLength={60} placeholder="Mis. BCA" value={f.bank} onChange={(event) => set({ bank: event.target.value })} /></label>
    <label>Nomor rekening<input maxLength={60} placeholder="Kosong = rekening di data pemilik" value={f.account} onChange={(event) => set({ account: event.target.value })} /></label>
    <label>Atas nama<input maxLength={120} placeholder={owner?.name} value={f.holder} onChange={(event) => set({ holder: event.target.value })} /></label>
    {codes.length > 0 && <label className="md:col-span-2">PPh yang dipotong<select value={f.wht} onChange={(event) => set({ wht: event.target.value })}><option value="">Tidak dipotong</option>{codes.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</select><span className="text-sm font-normal text-muted">Pastikan tarifnya dengan konsultan pajak.</span></label>}
    <label className="md:col-span-2">Catatan<input maxLength={500} value={f.notes} onChange={(event) => set({ notes: event.target.value })} /></label>
  </Form></QueryState>;
}

function Simulation({ terms, ready }: { terms: Terms; ready: boolean }) {
  // Hanya ketentuan yang memengaruhi hasil; dihitung sesaat setelah pengguna berhenti mengetik.
  const { unitId, ownerId, scheme, ownerPctBp, managementFeeBp, fixedMonthly, minGuaranteeMonthly, revenueBase, deductibles, startDate } = terms;
  const key = ready && startDate ? JSON.stringify({ unitId, ownerId, scheme, ownerPctBp, managementFeeBp, fixedMonthly, minGuaranteeMonthly, revenueBase, deductibles, startDate }) : '';
  const [result, setResult] = useState<{ key: string; data?: { active: boolean; months: Month[] }; error?: string }>();
  useEffect(() => {
    if (!key) return;
    let current = true;
    const timer = setTimeout(() => {
      post<{ active: boolean; months: Month[] }>('/owner-agreements/simulate', JSON.parse(key)).then(({ data }) => { if (current) setResult({ key, data }); }, (error: Error) => { if (current) setResult({ key, error: error.message }); });
    }, 500);
    return () => { current = false; clearTimeout(timer); };
  }, [key]);
  if (!key) return null;
  const data = result?.data;
  const stale = result?.key !== key;
  return <section className="space-y-2 rounded-panel border border-line p-4 md:col-span-2" aria-live="polite" aria-busy={stale}>
    <h3 className="font-bold">Kalau dipakai di bulan-bulan terakhir</h3>
    {result?.error ? <p className="text-sm text-[var(--red)]">{result.error}</p> : !data ? <p className="note">Menghitung…</p> : !data.months.length ? <p className="note">{data.active ? 'Belum ada bulan yang selesai sejak akuntansi dimulai.' : 'Simulasi tersedia setelah akuntansi diaktifkan.'}</p>
      : <div className={`overflow-x-auto${stale ? ' opacity-60' : ''}`}><table className="w-full text-left"><thead><tr><th scope="col">Bulan</th><th scope="col" className="text-right">Malam terjual</th><th scope="col" className="text-right">Pendapatan</th><th scope="col" className="text-right">Biaya</th><th scope="col" className="text-right">Untuk pemilik</th><th scope="col" className="text-right">Untuk operator</th></tr></thead>
        <tbody>{data.months.map((row) => <tr key={row.period}><td>{monthName(row.period)}</td>{[`${row.nightsSold} / ${row.nightsAvailable}`, amount(row.revenue), amount(row.deductions)].map((value, i) => <td key={i} className="text-right tabular-nums">{value}</td>)}
          <td className="text-right tabular-nums"><b>{amount(row.owner)}</b></td><td className="text-right tabular-nums">{amount(row.revenue - row.deductions - row.owner)}</td></tr>)}</tbody></table></div>}
  </section>;
}
