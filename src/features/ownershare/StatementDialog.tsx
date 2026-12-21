'use client';

import { Fragment, useState } from 'react';
import { Printer } from 'lucide-react';
import { Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { amount, monthName } from '@/features/accounting/shared';
import { usePrint } from '@/features/print/usePrint';
import { ReasonDialog, type Ask } from '@/features/purchasing/shared';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { pct, shareText, STATEMENT_COLORS, STATEMENT_STATUS, type StatementDetail, type StatementLine } from './shared';

type Row = { label: string; value?: number; kind?: 'title' | 'total'; line?: StatementLine };

/** Susunan laporan dari pendapatan sampai uang yang diterima; dipakai layar dan cetakan. */
function rowsOf(d: StatementDetail): Row[] {
  const { scheme } = d.agreement;
  const pick = (kind: StatementLine['kind'], sign = 1) => d.lines.filter((line) => line.kind === kind).map((line): Row => ({ label: line.category === 'ALLOCATED_COSTS' ? `Biaya bersama · ${line.description}` : line.description, value: line.amount * sign, line }));
  const [income, costs, adjust, offsets] = [pick('REVENUE'), pick('DEDUCTION', -1), pick('ADJUSTMENT'), pick('OFFSET', -1)];
  const earned = d.ownerShare + d.guaranteeTopup + d.adjustments;
  const cuts = d.wht > 0 || d.carriedOffset > 0 || offsets.length > 0;
  return [
    { label: 'Pendapatan', kind: 'title' }, ...(income.length ? income : [{ label: 'Tidak ada pendapatan bulan ini', value: 0 }]), ...(income.length > 1 ? [{ label: 'Jumlah pendapatan', value: d.revenue, kind: 'total' as const }] : []),
    ...(costs.length ? [{ label: 'Biaya yang dipotong', kind: 'title' as const }, ...costs, { label: 'Pendapatan setelah biaya', value: d.shareBase, kind: 'total' as const }] : []),
    { label: 'Bagian pemilik', kind: 'title' },
    ...(scheme === 'MANAGEMENT_FEE' ? [{ label: 'Pendapatan setelah biaya', value: d.shareBase }, { label: `Fee pengelolaan ${pct(d.agreement.managementFeeBp)}`, value: -d.managementFee }] : [{ label: scheme === 'FIXED_RENT' ? 'Sewa tetap' : `${pct(d.agreement.ownerPctBp)} dari ${rp(d.shareBase)}`, value: d.ownerShare }]),
    ...(d.guaranteeTopup > 0 ? [{ label: 'Tambahan jaminan minimum', value: d.guaranteeTopup }] : []), ...adjust, { label: 'Hak pemilik', value: earned, kind: 'total' },
    ...(cuts ? [{ label: 'Potongan', kind: 'title' as const }, ...(d.wht > 0 ? [{ label: 'PPh dipotong', value: -d.wht }] : []), ...(d.carriedOffset > 0 ? [{ label: 'Kekurangan bulan sebelumnya', value: -d.carriedOffset }] : []), ...offsets] : []),
    { label: 'Diterima pemilik', value: d.netPayable, kind: 'total' },
  ];
}
const shortage = (d: StatementDetail) => [d.carriedOut > 0 && `Kekurangan ${rp(d.carriedOut)} dipotong dari laporan bulan berikutnya.`, d.billed > 0 && `Kekurangan ${rp(d.billed)} ditagihkan ke pemilik.`].filter(Boolean).join(' ');

export function StatementDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { user, can } = useAuth();
  const toast = useToast();
  const { print, portal, printing } = usePrint();
  const detail = useResource<StatementDetail>(`/owner-statements/${id}`);
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState<string>();
  const [ask, setAsk] = useState<Ask>();
  const run = useWrite(({ to }: { to: string; done: string }) => post(`/owner-statements/${id}/${to}`));
  const go = (to: string, done: string) => run.mutate({ to, done }, { onSuccess: () => toast(done) });
  const adjust = useWrite((form: FormData) => post(`/owner-statements/${id}/adjustments`, { amount: NumberField(form, 'amount') * (Text(form, 'sign') === '-' ? -1 : 1), description: Text(form, 'description') }), () => { toast('Penyesuaian ditambahkan'); setAdding(false); });
  const d = detail.data;
  const manage = can('owner.share.manage');
  const editable = !!d && ['DRAFT', 'REVIEWED'].includes(d.status);
  const own = d?.reviewedBy === user?.id;
  return <Modal open wide title={d ? `Unit ${d.unitNumber} · ${monthName(d.period)}` : 'Laporan bagi hasil'} description={d && `${d.number} · ${d.ownerName}`} onClose={onClose}>
    <QueryState pending={detail.isPending} error={detail.error}>{d && <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2"><Chip color={STATEMENT_COLORS[d.status]!}>{STATEMENT_STATUS[d.status]}</Chip>
        <p className="text-sm text-muted">{fd(d.fromDate, true)} – {fd(d.toDate, true)} · terisi {d.nightsSold} dari {d.nightsAvailable} malam{d.nightsOwnerUse > 0 && `, dipakai pemilik ${d.nightsOwnerUse} malam`}</p>
        <button className="btn s ml-auto" disabled={printing} onClick={() => print(<StatementDocument d={d} company={user?.company?.name ?? ''} />, 'A4', `${d.number.replaceAll('/', '-')} ${d.unitNumber}`)}><Printer size={15} aria-hidden />Cetak / PDF</button></div>
      {d.voidReason && <p className="note">Dibatalkan {d.voidedByName}: {d.voidReason}</p>}
      <div className="overflow-x-auto"><table className="w-full text-left"><tbody>{rowsOf(d).map((row, i) => row.kind === 'title' ? <tr key={i}><th scope="colgroup" colSpan={2}>{row.label}</th></tr> : <Fragment key={row.line?.id ?? i}>
        <tr className={row.kind === 'total' ? 'bg-[var(--soft)]' : ''}>
          <td>{row.kind === 'total' ? <b>{row.label}</b> : row.line?.journals.length ? <button type="button" className="text-left underline-offset-2 hover:underline" aria-expanded={shown === row.line.id} onClick={() => setShown(shown === row.line!.id ? undefined : row.line!.id)}>{row.label}</button> : row.label}
            {row.line?.kind === 'ADJUSTMENT' && <p className="flex items-center gap-2 text-xs text-muted">Penyesuaian oleh {row.line.createdByName}
              {manage && editable && <button type="button" className="btn s d" disabled={run.isPending} onClick={() => go(`adjustments/${row.line!.id}/remove`, 'Penyesuaian dihapus')}>Hapus</button>}</p>}</td>
          <td className="text-right tabular-nums">{row.kind === 'total' ? <b>{row.value ? amount(row.value) : 0}</b> : amount(row.value)}</td></tr>
        {row.line && shown === row.line.id && <tr><td colSpan={2}><ul className="space-y-1 text-xs text-muted">{row.line.journals.map((item, n) => <li key={n} className="flex justify-between gap-3"><span>{fd(item.date, true)} · {item.memo} · {item.number}</span><span className="tabular-nums">{amount(item.amount)}</span></li>)}</ul></td></tr>}
      </Fragment>)}</tbody></table></div>
      {shortage(d) && <p className="note">{shortage(d)}</p>}
      {d.payout && <p className="text-sm">Dibayar {fd(d.payout.payoutDate, true)} · {d.payout.number}{d.payout.reference && ` · ${d.payout.reference}`}</p>}
      {(d.reviewedByName || d.approvedByName) && <p className="text-sm text-muted">{[d.reviewedByName && `Diperiksa ${d.reviewedByName}`, d.approvedByName && `disetujui ${d.approvedByName}`].filter(Boolean).join(', ')}</p>}
      {adding && <section className="rounded-panel border border-line p-4"><Form onSubmit={(form) => adjust.mutate(form)} pending={adjust.isPending} error={adjust.error} action="Simpan penyesuaian">
        <label>Jenis<select name="sign"><option value="+">Menambah hak pemilik</option><option value="-">Mengurangi hak pemilik</option></select></label><label>Nominal (Rp)<input name="amount" type="number" required min={1} /></label>
        <label className="md:col-span-2">Alasan<input name="description" required minLength={3} maxLength={300} placeholder="Tampil di laporan pemilik" /></label></Form></section>}
      {Boolean(run.error) && <ErrorState error={run.error} />}
      {d.status === 'REVIEWED' && can('owner.share.approve') && own && <p className="note">Menunggu disetujui orang lain, karena Anda yang memeriksanya.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {d.status !== 'VOIDED' && !d.payout && (editable ? manage || can('owner.share.approve') : can('owner.share.approve')) && <button className="btn d" onClick={() => setAsk({ path: `/owner-statements/${id}/void`, title: `Batalkan ${d.number}`, text: editable ? 'Laporan bisa dibuat ulang setelah dibatalkan.' : 'Jurnal dan semua potongannya dibalik. Laporan bisa dibuat ulang setelahnya.', action: 'Batalkan laporan', done: 'Laporan dibatalkan' })}>Batalkan</button>}
        {manage && editable && <><button className="btn" aria-expanded={adding} onClick={() => { adjust.reset(); setAdding(!adding); }}>Penyesuaian</button><button className="btn" disabled={run.isPending} onClick={() => go('recalculate', 'Sudah dihitung ulang dengan transaksi terbaru')}>Hitung ulang</button></>}
        {manage && d.status === 'DRAFT' && <button className="btn p" disabled={run.isPending} onClick={() => go('review', 'Laporan dikirim untuk disetujui')}>Sudah diperiksa</button>}
        {d.status === 'REVIEWED' && can('owner.share.approve') && !own && <button className="btn p" disabled={run.isPending} onClick={() => go('approve', 'Laporan disetujui dan dikirim ke pemilik')}>Setujui</button>}
      </div>
    </div>}</QueryState>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />{portal}
  </Modal>;
}

function StatementDocument({ d, company }: { d: StatementDetail; company: string }) {
  return <article className="doc report">
    <header className="head"><div><h2>{company}</h2><p><b>Laporan bagi hasil {monthName(d.period)}</b></p><p className="muted">{d.number}{['DRAFT', 'REVIEWED'].includes(d.status) && ' · DRAF'}{d.status === 'VOIDED' && ' · DIBATALKAN'}</p></div>
      <div className="right"><p><b>Unit {d.unitNumber}</b></p><p>{d.ownerName}</p><p className="muted">{shareText(d.agreement)}</p></div></header>
    <p>{fd(d.fromDate, true)} – {fd(d.toDate, true)}. Terisi {d.nightsSold} dari {d.nightsAvailable} malam{d.nightsOwnerUse > 0 && `, dipakai pemilik ${d.nightsOwnerUse} malam`}.</p>
    <table><tbody>{rowsOf(d).map((row, i) => row.kind === 'title' ? <tr key={i}><th colSpan={2}>{row.label}</th></tr> : <tr key={i}><td>{row.kind === 'total' ? <b>{row.label}</b> : row.label}</td><td className="num">{row.kind === 'total' ? <b>{row.value ? amount(row.value) : 0}</b> : amount(row.value)}</td></tr>)}</tbody></table>
    {shortage(d) && <p>{shortage(d)}</p>}
    {d.payout ? <p>Dibayar {fd(d.payout.payoutDate, true)} ({d.payout.number}).</p> : d.agreement.payoutAccount && <p>Rekening tujuan: {[d.agreement.payoutBankName, d.agreement.payoutAccount, d.agreement.payoutHolder && `a.n. ${d.agreement.payoutHolder}`].filter(Boolean).join(' ')}</p>}
    <p className="foot">Angka dalam rupiah; dalam kurung berarti mengurangi. Dibuat dengan MKASIR Living.</p>
  </article>;
}
