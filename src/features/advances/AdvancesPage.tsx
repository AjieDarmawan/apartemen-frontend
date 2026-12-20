'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Attachments, uploadAttachment } from '@/components/Attachments';
import { Card, Chip, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp } from '@/lib/format';
import { BookSelect, canCharge, COLORS, Decide, Facts, ITEM_KINDS, lineBody, LinesEditor, newLine, onDay, PayFields, payBody, ReasonDialog, useOptions, type Ask, type Options } from '@/features/purchasing/shared';

const ADVANCE_STATUS: Record<string, string> = { REQUESTED: 'Menunggu persetujuan', APPROVED: 'Siap dicairkan', DISBURSED: 'Belum dipertanggungjawabkan', SETTLED: 'Selesai', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan' };
const NOTE_STATUS: Record<string, string> = { SUBMITTED: 'Menunggu diperiksa', APPROVED: 'Disetujui', REJECTED: 'Ditolak' };
type Advance = { id: string; number: string; userId: string; userName: string | null; purpose: string; amount: number; propertyId: string | null; book: string; status: string; dueDate: string | null; remaining: number; late: boolean; pendingSettlement: boolean; settledAmount: number; returnedAmount: number; decisionNote: string | null; createdAt: string };
type Note = { id: string; number: string; advanceNumber: string | null; userId: string; userName: string | null; spentDate: string; total: number; reimburseAmount: number; reimbursedAmount: number; status: string; decisionNote: string | null; items: string };
type NoteDetail = Omit<Note, 'items'> & { notes: string | null; receipts: number; decidedByName: string | null; advance: { number: string; remaining: number } | null; lines: { id: string; itemKind: string; description: string; qty: number; amount: number; unitNumber: string | null; projectNumber: string | null; fundedBy: string; chargeToOwner: boolean }[] };

/** Kasbon (uang muka belanja karyawan) dan nota belanja yang diganti perusahaan. */
export function AdvancesPage() {
  const router = useRouter();
  const tab = useSearchParams().get('tab') === 'nota' ? 'nota' : '';
  return <>
    <PageHeader title="Kasbon & reimburse" subtitle="Uang belanja yang dipegang karyawan dan nota yang diganti perusahaan." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan kasbon">{([['', 'Kasbon'], ['nota', 'Nota & reimburse']] as const).map(([value, label]) =>
      <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''} onClick={() => router.replace(value ? '/kasbon?tab=nota' : '/kasbon', { scroll: false })}>{label}</button>)}</div>
    {tab ? <NotesTab /> : <AdvancesTab />}
  </>;
}

function AdvancesTab() {
  const { user, can } = useAuth();
  const filters = useFilters({ status: 'REQUESTED,APPROVED,DISBURSED' });
  const list = useList<Advance>(`/advances?${filters.params}`);
  const options = useOptions(can('advance.request') || can('advance.disburse'));
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<{ row: Advance; action: 'decide' | 'pay' | 'return' | 'note' }>();
  const [ask, setAsk] = useState<Ask>();
  const close = () => setOpen(undefined);
  return <Card title="Kasbon" subtitle={options.data && `Dipertanggungjawabkan paling lambat ${options.data.purchasing.advanceDueDays} hari setelah cair.`}
    actions={can('advance.request') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Ajukan kasbon</button>}>
    <ListFilters filters={filters} search="Nomor atau keperluan" status={[['REQUESTED,APPROVED,DISBURSED', 'Masih berjalan'], ...Object.entries(ADVANCE_STATUS)]} periodLabel="Diajukan" />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Tidak ada kasbon" columns={[
        { label: 'Kasbon', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{row.userName} · {onDay(row.createdAt)}</p></> },
        { label: 'Keperluan', render: (row) => <div className="max-w-sm">{row.purpose}</div> },
        { label: 'Jumlah', render: (row) => <><b className="tabular-nums">{rp(row.amount)}</b>{row.status === 'DISBURSED' && <p className="text-xs text-muted">sisa {rp(row.remaining)}</p>}</> },
        { label: 'Status', render: (row) => <><Chip color={row.late ? '--red' : COLORS[row.status]!}>{ADVANCE_STATUS[row.status]}</Chip>
          <p className={`text-xs ${row.late ? 'text-[var(--red)]' : 'text-muted'}`}>{row.status === 'DISBURSED' && row.dueDate ? `${row.late ? 'lewat batas' : 'batas'} ${fd(row.dueDate)}` : row.decisionNote}{row.pendingSettlement && ' · nota sedang diperiksa'}</p></> },
        { label: 'Aksi', render: (row) => { const mine = row.userId === user?.id; return <div className="flex flex-wrap gap-2">
          {row.status === 'REQUESTED' && !mine && can('advance.approve') && <button className="btn s p" onClick={() => setOpen({ row, action: 'decide' })}>Periksa</button>}
          {row.status === 'APPROVED' && can('advance.disburse') && <button className="btn s p" onClick={() => setOpen({ row, action: 'pay' })}>Cairkan</button>}
          {row.status === 'DISBURSED' && mine && !row.pendingSettlement && <button className="btn s p" onClick={() => setOpen({ row, action: 'note' })}>Kirim nota</button>}
          {row.status === 'DISBURSED' && can('advance.disburse') && !row.pendingSettlement && <button className="btn s" onClick={() => setOpen({ row, action: 'return' })}>Terima sisa uang</button>}
          {['REQUESTED', 'APPROVED'].includes(row.status) && (mine || can('advance.disburse')) && <button className="btn s d" onClick={() => setAsk({ path: `/advances/${row.id}/cancel`, title: `Batalkan ${row.number}`, text: row.purpose, action: 'Batalkan kasbon', done: 'Kasbon dibatalkan' })}>Batalkan</button>}
        </div>; } },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={creating} title="Ajukan kasbon" onClose={() => setCreating(false)}><QueryState pending={options.isPending} error={options.error}>{options.data && <AdvanceForm options={options.data} onDone={() => setCreating(false)} />}</QueryState></Modal>
    <Modal side open={!!open} title={open && `${{ decide: 'Periksa', pay: 'Cairkan', return: 'Sisa uang', note: 'Nota' }[open.action]} ${open.row.number}`} description={open && `${open.row.userName} · ${rp(open.row.amount)}`} onClose={close}>
      {open?.action === 'decide' ? <Decide path={`/advances/${open.row.id}/decide`} onDone={close} note={<p>{open.row.purpose}</p>} />
        : open?.action === 'note' && options.data ? <NoteForm options={options.data} advance={open.row} onDone={close} />
          : open && options.data && <CashForm key={open.row.id + open.action} options={options.data} row={open.row} action={open.action === 'pay' ? 'pay' : 'return'} onDone={close} />}
    </Modal>
    <ReasonDialog ask={ask} onClose={() => setAsk(undefined)} />
  </Card>;
}

function AdvanceForm({ options, onDone }: { options: Options; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const [book, setBook] = useState(options.books[0] ?? 'OPERATOR');
  const save = useWrite((form: FormData) => post<{ number: string }>('/advances', { purpose: Text(form, 'purpose'), amount: NumberField(form, 'amount'), propertyId: Text(form, 'propertyId') || undefined, book, clientRef: ref }), ({ data }) => { toast(`Kasbon ${data.number} diajukan`); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Ajukan">
    <label className="md:col-span-2">Keperluan<input name="purpose" required minLength={3} maxLength={300} placeholder="Mis. beli seal pompa dan ongkos kirim" /></label>
    <label>Jumlah (Rp)<input name="amount" type="number" required min={1} /></label>
    <label>Properti<select name="propertyId" defaultValue={options.properties[0]?.id}><option value="">Umum</option>{options.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <BookSelect options={options} value={book} onChange={setBook} />
  </Form>;
}

function CashForm({ options, row, action, onDone }: { options: Options; row: Advance; action: 'pay' | 'return'; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const save = useWrite((form: FormData) => post(`/advances/${row.id}/${action === 'pay' ? 'disburse' : 'return'}`, { ...payBody(form), clientRef: ref, ...(action === 'return' ? { amount: NumberField(form, 'amount') } : {}) }), () => { toast(action === 'pay' ? 'Kasbon dicairkan' : 'Pengembalian dicatat'); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action={action === 'pay' ? `Cairkan ${rp(row.amount)}` : 'Simpan'}>
    {action === 'return' && <label className="md:col-span-2">Uang yang dikembalikan (Rp)<input name="amount" type="number" required min={1} max={row.remaining} defaultValue={row.remaining} /></label>}
    <PayFields options={options} defaultMethod="CASH" />
  </Form>;
}

/** Nota belanja: untuk kasbon yang cair, atau reimburse bila memakai uang sendiri. */
function NoteForm({ options, advance, onDone }: { options: Options; advance?: Advance; onDone: () => void }) {
  const toast = useToast();
  const [ref] = useState(() => crypto.randomUUID());
  const [propertyId, setPropertyId] = useState(advance?.propertyId ?? options.properties[0]?.id ?? '');
  const [book, setBook] = useState(advance?.book ?? options.books[0] ?? 'OPERATOR');
  const [lines, setLines] = useState(() => [newLine({ itemKind: 'EXPENSE' })]);
  const total = lines.reduce((sum, line) => sum + Number(line.price || 0), 0);
  const save = useWrite(async (form: FormData) => {
    const { data } = await post<{ id: string; number: string }>('/settlements', {
      advanceId: advance?.id, propertyId: propertyId || undefined, book: advance ? undefined : book, spentDate: Text(form, 'spentDate'), notes: Text(form, 'notes') || undefined, clientRef: ref,
      lines: lines.map((line) => ({ ...lineBody(line, options.parts), amount: Number(line.price), chargeToOwner: canCharge({ ...line, months: '' }, book) && line.toOwner })),
    });
    try {
      for (const file of form.getAll('receipts')) if (file instanceof File && file.size) await uploadAttachment({ ownerType: 'ADVANCE', ownerId: data.id }, 'RECEIPT', file);
      return { data };
    } catch (error) { return { data, failed: (error as Error).message }; }
  }, ({ data, failed }: { data: { number: string }; failed?: string }) => { toast(failed ? `${data.number} diajukan, tetapi foto notanya gagal diunggah (${failed}). Tambahkan dari tab Nota.` : `${data.number} diajukan`, !!failed); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Kirim nota">
    <label>Tanggal belanja<input name="spentDate" type="date" required max={options.today} defaultValue={options.today} /></label>
    <label>Properti<select value={propertyId} onChange={(event) => { setPropertyId(event.target.value); setLines(lines.map((line) => ({ ...line, sparePartId: '', unitId: '', projectId: '' }))); }}><option value="">Umum</option>{options.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    {!advance && <BookSelect options={options} value={book} onChange={setBook} />}
    <LinesEditor lines={lines} onChange={setLines} options={options} propertyId={propertyId} book={book} total />
    <label>Foto nota<input name="receipts" type="file" multiple required={lines.some((line) => Number(line.price) > options.purchasing.receiptAbove)} accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
    <label>Catatan<input name="notes" maxLength={300} /></label>
    {advance && total > 0 && <p className="text-sm text-muted md:col-span-2">{total > advance.remaining ? `Lebih ${rp(total - advance.remaining)} dari kasbon; kelebihannya diganti perusahaan setelah disetujui.` : total < advance.remaining ? `Sisa ${rp(advance.remaining - total)} dikembalikan ke Finance.` : 'Pas dengan sisa kasbon.'}</p>}
  </Form>;
}

function NotesTab() {
  const { can } = useAuth();
  const filters = useFilters({ status: '' });
  const list = useList<Note>(`/settlements?${filters.params}`);
  const options = useOptions(can('advance.request') || can('advance.disburse'));
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const [paying, setPaying] = useState<Note>();
  const toast = useToast();
  const pay = useWrite((form: FormData) => post(`/settlements/${paying!.id}/reimburse`, payBody(form)), () => { toast('Reimburse dibayar'); setPaying(undefined); });
  return <Card title="Nota & reimburse" subtitle="Nota kasbon, dan belanja memakai uang sendiri yang diganti perusahaan."
    actions={can('advance.request') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Ajukan reimburse</button>}>
    <ListFilters filters={filters} search="Nomor, barang, atau catatan" status={NOTE_STATUS} periodLabel="Tanggal belanja" />
    <QueryState pending={list.result.isPending} error={list.result.error}>
      <DataTable rows={list.result.data?.data ?? []} empty="Belum ada nota" columns={[
        { label: 'Nota', render: (row) => <><b>{row.number}</b><p className="text-xs text-muted">{row.userName} · {fd(row.spentDate, true)}</p></> },
        { label: 'Belanja', render: (row) => <div className="max-w-sm">{row.items}<p className="text-xs text-muted">{row.advanceNumber ? `kasbon ${row.advanceNumber}` : 'uang sendiri'}</p></div> },
        { label: 'Total', render: (row) => <><b className="tabular-nums">{rp(row.total)}</b>{row.reimburseAmount > 0 && <p className="text-xs text-muted">{row.reimbursedAmount ? 'sudah diganti' : 'harus diganti'} {rp(row.reimburseAmount)}</p>}</> },
        { label: 'Status', render: (row) => <><Chip color={row.status === 'APPROVED' ? '--grn' : COLORS[row.status]!}>{NOTE_STATUS[row.status]}</Chip>{row.decisionNote && <p className="text-xs text-muted">{row.decisionNote}</p>}</> },
        { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2"><button className={`btn s${row.status === 'SUBMITTED' && can('advance.approve') ? ' p' : ''}`} onClick={() => setOpenId(row.id)}>{row.status === 'SUBMITTED' && can('advance.approve') ? 'Periksa' : 'Lihat'}</button>
          {row.status === 'APPROVED' && row.reimburseAmount > row.reimbursedAmount && can('advance.disburse') && <button className="btn s p" onClick={() => { pay.reset(); setPaying(row); }}>Bayar</button>}</div> },
      ]} />{list.pages}
    </QueryState>
    <Modal side open={creating} title="Ajukan reimburse" description="Belanja memakai uang sendiri" onClose={() => setCreating(false)}><QueryState pending={options.isPending} error={options.error}>{options.data && <NoteForm options={options.data} onDone={() => setCreating(false)} />}</QueryState></Modal>
    <Modal side open={!!paying} title={paying && `Bayar ${paying.number}`} description={paying && `${paying.userName} · ${rp(paying.reimburseAmount)}`} onClose={() => setPaying(undefined)}>
      {paying && options.data && <Form onSubmit={(form) => pay.mutate(form)} pending={pay.isPending} error={pay.error} action={`Bayar ${rp(paying.reimburseAmount)}`}><PayFields options={options.data} /></Form>}
    </Modal>
    {openId && <NoteDialog id={openId} onClose={() => setOpenId(undefined)} />}
  </Card>;
}

function NoteDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { user, can } = useAuth();
  const detail = useResource<NoteDetail>(`/settlements/${id}`);
  const row = detail.data;
  return <Modal open wide title={row ? `${row.number} · ${row.userName}` : 'Nota'} description={row && `${row.advance ? `Kasbon ${row.advance.number}` : 'Reimburse'} · ${fd(row.spentDate, true)}`} onClose={onClose}>
    <QueryState pending={detail.isPending} error={detail.error}>{row && <div className="space-y-5">
      <Chip color={row.status === 'APPROVED' ? '--grn' : COLORS[row.status]!}>{NOTE_STATUS[row.status]}</Chip>
      <DataTable rows={row.lines} columns={[{ label: 'Belanja', render: (line) => <>{line.description}<p className="text-xs text-muted">{[ITEM_KINDS[line.itemKind], line.unitNumber && `unit ${line.unitNumber}`, line.projectNumber && `proyek ${line.projectNumber}`, line.fundedBy === 'SINKING_FUND' && 'dana cadangan', line.chargeToOwner && 'ditanggung pemilik'].filter(Boolean).join(' · ')}</p></> }, { label: 'Jumlah', render: (line) => line.qty }, { label: 'Harga', render: (line) => <b className="tabular-nums">{rp(line.amount)}</b> }]} />
      <Facts rows={[['Total nota', <b key="t">{rp(row.total)}</b>], ['Sisa kasbon', row.status === 'SUBMITTED' && row.advance && rp(row.advance.remaining)], ['Diganti perusahaan', row.reimburseAmount > 0 && rp(row.reimburseAmount)], ['Diputuskan oleh', row.decidedByName], ['Catatan', row.notes], ['Alasan', row.decisionNote]]} />
      <Attachments ownerType="ADVANCE" ownerId={id} readOnly={row.status !== 'SUBMITTED' || row.userId !== user?.id} heading="Foto nota" />
      {row.status === 'SUBMITTED' && row.userId !== user?.id && can('advance.approve') && <Decide path={`/settlements/${id}/decide`} approve="Setujui nota" onDone={onClose} note={!row.receipts ? <p className="text-sm text-[var(--red)]">Belum ada foto nota.</p> : undefined} />}
    </div>}</QueryState>
  </Modal>;
}
