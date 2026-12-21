import { Fragment, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get, patch } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { fd, rp, UNIT_STATUS } from '../../lib/format';
import { Chip, ErrorState, Loading, Modal, useToast } from '../../components/ui';
import { Attachments } from '../../components/Attachments';
import { PriceDialog } from '../pricing/PriceDialog';
import { SOURCE } from '../pricing/types';
import { UnitFormDialog } from './UnitFormDialog';
import { UnitInventory } from './UnitInventory';
import { UnitBlocks } from './UnitBlocks';
import { UnitOccupants } from './UnitOccupants';
import type { UnitDetail } from './types';

const OP_LABEL = { READY: 'Siap huni', CLEANING: 'Sedang dibersihkan', MAINTENANCE: 'Sedang diperbaiki', INACTIVE: 'Nonaktif' } as const;
const NEXT: Record<string, (keyof typeof OP_LABEL)[]> = { READY: ['CLEANING', 'MAINTENANCE', 'INACTIVE'], CLEANING: ['READY', 'MAINTENANCE'], MAINTENANCE: ['READY', 'CLEANING'], INACTIVE: ['READY'] };
const BK_COLOR: Record<string, string> = { CHECKED_IN: '--vio', CONFIRMED: '--blu', AWAITING_PAYMENT: '--amb', PENDING: '--amb', COMPLETED: '--grn', CANCELLED: '--gry', EXPIRED: '--gry', CHECKED_OUT: '--cya' };

export function UnitDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['unit', id], queryFn: () => get<UnitDetail>(`/units/${id}`).then((r) => r.data), enabled: !!id });
  const [next, setNext] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => { setNext(''); setReason(''); }, [id]);
  const m = useMutation({
    mutationFn: () => patch(`/units/${id}/status`, { status: next, reason: reason || undefined }),
    onSuccess: () => { toast(`Unit ${q.data?.number} → ${OP_LABEL[next as keyof typeof OP_LABEL]}`); qc.invalidateQueries({ queryKey: ['units'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); qc.invalidateQueries({ queryKey: ['unit', id] }); setNext(''); },
    onError: (e) => toast(e.message, true),
  });
  const [editing, setEditing] = useState<'unit' | 'price'>();
  const reset = useMutation({
    mutationFn: () => api(`/prices?unitId=${id}`, { method: 'DELETE' }),
    onSuccess: () => { toast('Harga khusus unit dihapus'); void qc.invalidateQueries(); },
    onError: (e) => toast(e.message, true),
  });
  const u = q.data;
  const s = u && UNIT_STATUS[u.status]!;
  const options = u ? NEXT[u.operationalStatus]!.filter((x) => x !== 'INACTIVE' || can('unit.manage')) : [];

  return (<>
    <Modal open={!!id} onClose={onClose} title={u ? <>Unit {u.number} <Chip color={s!.color}>{s!.label}</Chip></> : 'Unit'}
      footer={u && can('unit.status.update') && options.length > 0 ? (
        <>
          <select aria-label="Status operasional baru" value={next} onChange={(e) => setNext(e.target.value)} style={{ width: 'auto' }}>
            <option value="">Ubah status operasional…</option>
            {options.map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}
          </select>
          {next && <input aria-label="Alasan" placeholder="Alasan (opsional)" value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: 220 }} />}
          <button className="btn p" disabled={!next || m.isPending} onClick={() => m.mutate()}>Simpan</button>
        </>
      ) : undefined}>
      {q.isLoading && <Loading />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {u && (
        <>
          <div className="grid g2">
            <div className="rcpt"><dl>
              <dt>Tipe</dt><dd>{u.unitType.name} · {u.unitType.bedrooms || 'Studio'} KT / {u.unitType.bathrooms} KM</dd>
              <dt>Lokasi</dt><dd>{u.tower.name}{u.block ? ` · ${u.block}` : ''} · Lantai {u.floor}</dd>
              <dt>Luas</dt><dd>{u.areaM2} m² · kapasitas {u.unitType.capacity} orang</dd>
              <dt>Status fisik</dt><dd>{OP_LABEL[u.operationalStatus]}</dd>
              {u.pricing?.items.filter((item) => item.isActive).map((item) => <Fragment key={item.rentalTypeId}><dt>{item.name}</dt><dd>{rp(item.price)} · deposit {rp(item.deposit)}</dd></Fragment>)}
              {!u.pricing && <><dt>Harga</dt><dd>Belum diisi</dd></>}
              {u.pricing && <><dt>Asal harga</dt><dd>{SOURCE[u.pricing.source]}</dd></>}
              {u.upcoming.map((row) => <Fragment key={row.effectiveFrom}><dt>Mulai {fd(row.effectiveFrom, true)}</dt><dd>{row.items.filter((item) => item.isActive).map((item) => `${item.name} ${rp(item.price)}`).join(' · ')}</dd></Fragment>)}
              {u.notes && <><dt>Catatan</dt><dd>{u.notes}</dd></>}
            </dl>
            {can('unit.manage') && <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn s" onClick={() => setEditing('unit')}>Ubah unit</button>
              <button className="btn s" onClick={() => setEditing('price')}>{u.ownPricing ? 'Ubah harga khusus' : 'Pasang harga khusus'}</button>
              {u.ownPricing && <button className="btn s" disabled={reset.isPending} onClick={() => reset.mutate()}>Hapus harga khusus</button>}
            </div>}</div>
            <div className="rcpt">
              <b>Penghuni saat ini</b>
              <p className="note">{u.currentBooking ? `${u.currentBooking.guestName} · ${u.currentBooking.code} · s/d ${fd(u.currentBooking.endDate, true)}` : 'Tidak ada penghuni'}</p>
              <b>Booking berikutnya</b>
              <p className="note">{u.nextBooking ? `${u.nextBooking.code} · ${fd(u.nextBooking.startDate)} – ${fd(u.nextBooking.endDate, true)}` : 'Belum ada'}</p>
            </div>
          </div>
          {id && <UnitInventory key={`inv-${id}`} id={id} />}
          {id && <UnitBlocks id={id} />}
          {id && <Attachments ownerType="UNIT" ownerId={id} />}
          {id && can('guest.view') && <section><h3 className="mb-2">Pernah tinggal di unit ini</h3><UnitOccupants key={`occ-${id}`} id={id} onOpen={onClose} /></section>}
          <h3>Riwayat booking</h3>
          {u.history.length ? (
            <div className="scroll"><table className="stack"><thead><tr><th>Booking</th><th>Penyewa</th><th>Periode</th><th>Status</th></tr></thead><tbody>
              {u.history.map((h) => <tr key={h.id}><td>{h.code}</td><td>{h.guestName}</td><td>{fd(h.startDate)} – {fd(h.endDate, true)}</td><td><Chip color={BK_COLOR[h.status] ?? '--gry'}>{h.status.replace('_', ' ').toLowerCase()}</Chip></td></tr>)}
            </tbody></table></div>
          ) : <p className="note">Belum ada riwayat</p>}
        </>
      )}
    </Modal>
    {u && editing === 'unit' && <UnitFormDialog unit={u} onClose={() => setEditing(undefined)} />}
    {u && editing === 'price' && <PriceDialog edit={{ target: { unitId: u.id }, title: `Harga unit ${u.number}`, current: (u.upcoming.at(-1) ?? u.pricing)?.items, note: `Hanya untuk unit ${u.number}.` }} onClose={() => setEditing(undefined)} />}
  </>);
}
