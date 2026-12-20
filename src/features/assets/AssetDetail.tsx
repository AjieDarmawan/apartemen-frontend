'use client';

import { useState } from 'react';
import { Attachments } from '@/components/Attachments';
import { Chip, useToast } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import type { Unit } from '@/features/bookings/types';
import { INTERVAL_UNITS, TICKET_COLORS, TICKET_STATUS } from '@/features/operations/labels';
import { QrCode } from '@/features/security/QrCode';
import { when } from '@/features/security/labels';
import { PAYMENT_METHODS } from '@/features/finance/labels';
import { FUNDS } from '@/features/purchasing/shared';
import { monthName } from '@/features/accounting/shared';
import { AssetForm, PlaceFields, placeOf } from './AssetForm';
import { ASSET_CATEGORIES, ASSET_SOURCES, CONDITION_COLORS, CONDITIONS, DISPOSAL, EVENTS, WARRANTY, WARRANTY_COLORS } from './labels';
import type { AssetDetail } from './types';

type Action = 'check' | 'move' | 'edit' | 'dispose';

/** Detail aset: identitas, nilai, kondisi, riwayat, tiket maintenance, dan lampiran. */
export function AssetDetailView({ id, onPrint }: { id: string; onPrint: (asset: AssetDetail) => void }) {
  const detail = useResource<AssetDetail>(`/assets/${id}`);
  return <QueryState pending={detail.isPending} error={detail.error}>{detail.data && <Body asset={detail.data} onPrint={onPrint} />}</QueryState>;
}

function Body({ asset, onPrint }: { asset: AssetDetail; onPrint: (asset: AssetDetail) => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const [action, setAction] = useState<Action>();
  const [condition, setCondition] = useState(asset.condition);
  const units = useResource<Unit[]>(`/units?propertyId=${asset.propertyId}`, action === 'move');
  const [method, setMethod] = useState('SOLD');
  const [payBy, setPayBy] = useState('BANK_TRANSFER');
  const cash = useResource<{ id: string; name: string; kind: string }[]>('/accounting/cash-accounts/options', action === 'dispose' && (can('expense.manage') || can('accounting.view')));
  const sources = (cash.data ?? []).filter((row) => ['CASH', 'PETTY_CASH'].includes(row.kind) === (payBy === 'CASH'));
  const bad = ['POOR', 'BROKEN'].includes(condition);
  const run = useWrite((form: FormData) => {
    if (action === 'check') return post(`/assets/${asset.id}/check`, { condition, note: Text(form, 'note') || undefined, createTicket: form.get('createTicket') === 'on' });
    if (action === 'move') return post(`/assets/${asset.id}/move`, { ...placeOf(form), note: Text(form, 'note') || undefined, custodian: Text(form, 'custodian') || undefined });
    return post(`/assets/${asset.id}/dispose`, { method, ...(method === 'SOLD' ? { value: NumberField(form, 'value') || 0, paymentMethod: payBy, cashAccountId: Text(form, 'cashAccountId') || undefined } : {}), reason: Text(form, 'reason') });
  }, () => { toast(action === 'check' ? 'Kondisi aset dicatat' : action === 'move' ? 'Lokasi aset diperbarui' : 'Aset dihapuskan dari daftar'); setAction(undefined); });
  const choose = (next: Action) => { run.reset(); setCondition(asset.condition); setAction(action === next ? undefined : next); };
  const openTicket = asset.tickets.some((row) => !['COMPLETED', 'VERIFIED', 'CLOSED'].includes(row.status));
  const active = asset.status === 'ACTIVE';
  const facts: [string, React.ReactNode][] = [
    ['Lokasi', asset.location], ['Penanggung jawab', asset.custodian], ['Merek / model', [asset.brand, asset.model].filter(Boolean).join(' · ')], ['Nomor seri', asset.serialNo],
    ['Tanggal beli', asset.purchaseDate && fd(asset.purchaseDate, true)], ['Vendor', asset.vendor], ['Asal', ASSET_SOURCES[asset.source]], ['Dibiayai dari', asset.fundedBy === 'SINKING_FUND' && FUNDS.SINKING_FUND], ['Harga beli', rp(asset.purchasePrice)],
    ['Nilai buku', <>{rp(asset.bookValue)}{asset.usefulLifeMonths ? <span className="text-muted"> · disusutkan {(asset.usefulLifeMonths / 12).toLocaleString('id-ID')} tahun</span> : <span className="text-muted"> · tidak disusutkan</span>}</>],
    ['Garansi', asset.warrantyUntil && <><Chip color={WARRANTY_COLORS[asset.warranty]}>{WARRANTY[asset.warranty]}</Chip> {fd(asset.warrantyUntil, true)}</>],
    ['Total biaya perbaikan', rp(asset.maintenanceCost)], ['Terakhir dicek', asset.lastCheckedAt && `${when(asset.lastCheckedAt)} · ${asset.lastCheckedByName ?? '—'}`], ['Catatan', asset.notes],
  ];

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start gap-4">
      <QrCode value={asset.tagCode} size={84} />
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-bold">{asset.name}</h3>
        <p className="text-sm text-muted">{asset.code} · {ASSET_CATEGORIES[asset.category]}</p>
        <p className="mt-2">{active ? <Chip color={CONDITION_COLORS[asset.condition]}>{CONDITIONS[asset.condition]}</Chip> : <Chip color="--gry">{DISPOSAL[asset.disposalMethod ?? '']} · {fd(asset.disposedAt!, true)}</Chip>}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {active && can('asset.check') && <button className={`btn${action === 'check' ? ' p' : ''}`} onClick={() => choose('check')}>Cek kondisi</button>}
        {active && can('asset.manage') && <>
          <button className={`btn${action === 'move' ? ' p' : ''}`} onClick={() => choose('move')}>Pindah lokasi</button>
          <button className={`btn${action === 'edit' ? ' p' : ''}`} onClick={() => choose('edit')}>Ubah data</button>
          <button className="btn d" onClick={() => choose('dispose')}>Hapuskan</button>
        </>}
        <button className="btn" onClick={() => onPrint(asset)}>Cetak label</button>
      </div>
    </div>

    {action === 'edit' && <section className="rounded-panel border border-line p-4"><AssetForm asset={asset} onDone={() => { toast('Data aset diperbarui'); setAction(undefined); }} /></section>}
    {action && action !== 'edit' && <section className="rounded-panel border border-line p-4">
      <Form key={action} onSubmit={(form) => run.mutate(form)} pending={run.isPending} error={run.error ?? units.error} action={action === 'check' ? 'Simpan hasil cek' : action === 'move' ? 'Pindahkan' : 'Hapuskan aset'}>
        {action === 'check' && <>
          <label>Kondisi<select value={condition} onChange={(event) => setCondition(event.target.value)}>{Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Catatan{bad && ' (wajib)'}<input name="note" maxLength={300} required={bad} placeholder={bad ? 'Bunyi kasar, bocor, tidak menyala…' : ''} /></label>
          {bad && can('maintenance.create') && <label className="flex items-center md:col-span-2"><input type="checkbox" name="createTicket" defaultChecked={!openTicket} />Buat tiket maintenance dan beri tahu teknisi{openTicket && ' (sudah ada tiket yang masih terbuka)'}</label>}
        </>}
        {action === 'move' && <>
          <PlaceFields units={units.data ?? []} />
          <label>Penanggung jawab baru<input name="custodian" maxLength={120} placeholder="Kosong = tidak berubah" /></label>
          <label>Alasan<input name="note" maxLength={300} /></label>
        </>}
        {action === 'dispose' && <>
          <label>Cara<select value={method} onChange={(event) => setMethod(event.target.value)}>{Object.entries(DISPOSAL).filter(([value]) => value !== 'RETURNED').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {method === 'SOLD' && <>
            <label>Uang yang diterima (Rp)<input name="value" type="number" required min={0} /></label>
            <label>Diterima lewat<select value={payBy} onChange={(event) => setPayBy(event.target.value)}>{Object.entries(PAYMENT_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            {sources.length > 0 && <label>Masuk ke rekening<select key={payBy} name="cashAccountId" defaultValue=""><option value="">Rekening bawaan</option>{sources.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
          </>}
          <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label>
          <p className="note md:col-span-2">Riwayatnya tetap tersimpan. Aset yang sudah dihapuskan tidak bisa diaktifkan lagi. Bila akuntansi aktif, nilai buku yang tersisa, uang penjualan, dan laba atau ruginya langsung dijurnal.</p>
        </>}
      </Form>
    </section>}

    <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">{facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd>{value}</dd></div>)}
      {asset.disposalReason && <div><dt className="text-muted">Alasan dihapuskan</dt><dd>{asset.disposalReason}{!!asset.disposalValue && ` · diterima ${rp(asset.disposalValue)}`}</dd></div>}
    </dl>

    <div className="grid gap-5 md:grid-cols-2">
      <section>
        <h3 className="mb-2 font-bold">Riwayat aset</h3>
        <ul className="space-y-2 text-sm">{asset.events.map((row) => <li key={row.id}>
          <b>{EVENTS[row.type]}</b>{row.type === 'MOVED' ? ` · ${row.fromValue} → ${row.toValue}` : row.type === 'CONDITION' ? ` · ${CONDITIONS[row.fromValue ?? '']} → ${CONDITIONS[row.toValue ?? '']}` : row.type === 'REGISTERED' ? ` · ${row.toValue}` : row.type === 'REVALUED' ? ` · ${rp(Number(row.fromValue))} → ${rp(Number(row.toValue))}` : ''}
          <p className="text-xs text-muted">{[when(row.createdAt), row.createdByName, row.note].filter(Boolean).join(' · ')}</p>
        </li>)}</ul>
      </section>
      <section>
        <h3 className="mb-2 font-bold">Perbaikan & perawatan</h3>
        {asset.schedules.map((row) => <p key={row.id} className="mb-2 text-sm"><Chip color="--vio">Jadwal</Chip> {row.title} · tiap {row.intervalValue} {INTERVAL_UNITS[row.intervalUnit]}, berikutnya {fd(row.nextDueDate.slice(0, 10), true)}</p>)}
        {asset.tickets.length ? <ul className="space-y-2 text-sm">{asset.tickets.map((row) => <li key={row.id}><Chip color={TICKET_COLORS[row.status] ?? '--gry'}>{TICKET_STATUS[row.status]}</Chip> {row.description}
          <p className="text-xs text-muted">{when(row.createdAt)}{row.cost > 0 && ` · ${rp(row.cost)}`}</p></li>)}</ul> : <p className="text-sm text-muted">Belum pernah ada tiket untuk aset ini.</p>}
      </section>
    </div>
    {asset.depreciation.length > 0 && <details className="rounded-panel border border-line p-4">
      <summary className="cursor-pointer font-bold">Penyusutan per bulan ({asset.depreciation.length} bulan tercatat)</summary>
      <div className="mt-3 max-h-72 overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th scope="col">Bulan</th><th scope="col" className="text-right">Penyusutan</th><th scope="col" className="text-right">Akumulasi</th><th scope="col" className="text-right">Nilai buku</th></tr></thead>
        <tbody>{asset.depreciation.map((row) => <tr key={row.period}><td>{monthName(row.period)}</td><td className="text-right tabular-nums">{rp(row.amount)}</td><td className="text-right tabular-nums">{rp(row.accumulated)}</td><td className="text-right tabular-nums">{rp(row.bookValue)}</td></tr>)}</tbody></table></div>
    </details>}
    <Attachments ownerType="ASSET" ownerId={asset.id} />
  </div>;
}
